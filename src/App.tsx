import { useCallback, useEffect, useRef, useState } from 'react'
import { BattleScreen } from './components/BattleScreen'
import { FortuneDraw } from './components/FortuneDraw'
import { GeneralReveal } from './components/GeneralReveal'
import { HomeScreen } from './components/HomeScreen'
import { LoginGate } from './components/LoginGate'
import { ResultScreen } from './components/ResultScreen'
import { WeaponChoiceScreen } from './components/WeaponChoiceScreen'
import { WeaponDraw } from './components/WeaponDraw'
import { nativeWeaponForGeneral } from './data/generals'
import { getFoundationManual } from './data/manuals'
import { drawFortune, drawGeneral, drawWeapon } from './lib/draw'
import {
  canChooseWeaponSource,
  createBorrowedWeapon,
  resolveWeaponAfterBattle,
  type StoreOutcome,
} from './lib/inventory'
import {
  applyManualInsight,
  createFoundationOwned,
  ensureManualSave,
  resolveActiveManual,
} from './lib/manuals'
import { applyExp } from './lib/player'
import { clearLegacyFullSave } from './lib/storage'
import {
  getStoredPlayerId,
  loginWithEmail,
  logoutLocal,
  persistGame,
  resetGame,
  resumeGame,
} from './services/gameApi'
import type {
  BattleResult,
  Combatant,
  FortuneLevel,
  GamePhase,
  GameSave,
  General,
  Weapon,
  WeaponSource,
} from './types/game'

interface SessionDraft {
  fortune: FortuneLevel
  weapon: Weapon
  ally: General
  enemy: General
  enemyWeapon: Weapon
  weaponSource: WeaponSource
  manualId: string
}

export default function App() {
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [save, setSave] = useState<GameSave | null>(null)
  const [loading, setLoading] = useState(true)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [needsLogin, setNeedsLogin] = useState(false)
  const [legacyBindId, setLegacyBindId] = useState<string | null>(null)
  const [phase, setPhase] = useState<GamePhase>('home')
  const [draft, setDraft] = useState<SessionDraft | null>(null)
  const [borrowingFortune, setBorrowingFortune] = useState(false)
  const [lastResult, setLastResult] = useState<{
    result: BattleResult
    ally: General
    enemy: General
    weapon: Weapon
    manualName: string
    storeOutcome: StoreOutcome | null
    weaponExpAwarded: number
    previousLevel: number
    playerLevel: number
  } | null>(null)
  const saveRef = useRef<GameSave | null>(null)
  const settlingBattleRef = useRef(false)

  useEffect(() => {
    saveRef.current = save
  }, [save])

  useEffect(() => {
    clearLegacyFullSave()
    resumeGame()
      .then((session) => {
        if (session) {
          setPlayerId(session.playerId)
          setEmail(session.email)
          setSave(session.save)
          setNeedsLogin(false)
          return
        }
        const orphanId = getStoredPlayerId()
        setLegacyBindId(orphanId)
        setNeedsLogin(true)
      })
      .catch((err: unknown) => {
        setLoadError(err instanceof Error ? err.message : '加载失败')
      })
      .finally(() => setLoading(false))
  }, [])

  const handleLogin = async (nextEmail: string) => {
    setLoginBusy(true)
    setLoadError(null)
    try {
      let result
      try {
        result = await loginWithEmail(nextEmail, legacyBindId)
      } catch (bindErr) {
        // 邮箱已被其他档占用：改为登录该邮箱存档
        if (!legacyBindId) throw bindErr
        result = await loginWithEmail(nextEmail)
      }
      setPlayerId(result.playerId)
      setEmail(result.email)
      setSave(result.save)
      setLegacyBindId(null)
      setNeedsLogin(false)
      setPhase('home')
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : '登录失败')
    } finally {
      setLoginBusy(false)
    }
  }

  const handleLogout = () => {
    logoutLocal()
    setPlayerId(null)
    setEmail(null)
    setSave(null)
    setDraft(null)
    setLastResult(null)
    setLegacyBindId(null)
    setNeedsLogin(true)
    setPhase('home')
    setLoadError(null)
  }

  const updateSave = useCallback(
    async (next: GameSave, battle?: Parameters<typeof persistGame>[2]) => {
      setSave(next)
      if (!playerId) return
      try {
        const persisted = await persistGame(playerId, next, battle)
        setSave(persisted)
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : '保存失败')
      }
    },
    [playerId],
  )

  const canStartDaily = Boolean(save) // Demo：可反复挑战以验证气运匹配

  const borrowFortune = async (): Promise<FortuneLevel | null> => {
    if (!save) return null
    setBorrowingFortune(true)
    const fortune = drawFortune(save.player.luck)
    try {
      await updateSave({
        ...save,
        daily: {
          ...save.daily,
          fortune,
        },
      })
      return fortune
    } finally {
      setBorrowingFortune(false)
    }
  }

  const beginFortuneMatch = useCallback(
    (current: GameSave) => {
      const hadFortune = Boolean(current.daily.fortune)
      const fortune = current.daily.fortune ?? drawFortune(current.player.luck)
      const weapon = createBorrowedWeapon(drawWeapon(fortune))
      const ally = drawGeneral(fortune)
      const enemy = drawGeneral(fortune, ally.id)
      // 制定己方 vs 本命敌方（与海报矩阵一致）
      const enemyWeapon = nativeWeaponForGeneral(enemy)
      const { manuals, activeManualIdByType } = ensureManualSave(
        current.manuals,
        current.activeManualIdByType,
      )
      const manualId =
        activeManualIdByType[weapon.type] ?? getFoundationManual(weapon.type).id

      setDraft({
        fortune,
        weapon,
        ally,
        enemy,
        enemyWeapon,
        weaponSource: 'fortune',
        manualId,
      })
      void updateSave({
        ...current,
        manuals,
        activeManualIdByType,
        daily: {
          ...current.daily,
          fortune,
          drawnWeaponId: weapon.id,
          allyGeneralId: ally.id,
        },
      })
      setPhase(hadFortune ? 'weapon' : 'fortune')
    },
    [updateSave],
  )

  const beginOwnedMatch = useCallback(
    (current: GameSave, weaponId: string) => {
      const owned = current.weapons.find((w) => w.id === weaponId)
      if (!owned) return

      const hadFortune = Boolean(current.daily.fortune)
      const fortune = current.daily.fortune ?? drawFortune(current.player.luck)
      const ally = drawGeneral(fortune)
      const enemy = drawGeneral(fortune, ally.id)
      const enemyWeapon = nativeWeaponForGeneral(enemy)
      const { manuals, activeManualIdByType } = ensureManualSave(
        current.manuals,
        current.activeManualIdByType,
      )
      const manualId =
        activeManualIdByType[owned.type] ?? getFoundationManual(owned.type).id

      setDraft({
        fortune,
        weapon: owned,
        ally,
        enemy,
        enemyWeapon,
        weaponSource: 'owned',
        manualId,
      })
      void updateSave({
        ...current,
        manuals,
        activeManualIdByType,
        activeWeaponId: weaponId,
        daily: {
          ...current.daily,
          fortune,
          drawnWeaponId: owned.id,
          allyGeneralId: ally.id,
        },
      })
      setPhase(hadFortune ? 'reveal' : 'fortune')
    },
    [updateSave],
  )

  const startDaily = () => {
    if (!save) return

    if (canChooseWeaponSource(save.player.level, save.weapons.length)) {
      setPhase('weapon_choice')
      return
    }

    beginFortuneMatch(save)
  }

  const continueAfterFortune = () => {
    if (draft?.weaponSource === 'owned') {
      setPhase('reveal')
      return
    }
    setPhase('weapon')
  }

  const continueToReveal = () => setPhase('reveal')

  const continueToBattle = () => {
    if (!draft || !save) return

    const { manuals, activeManualIdByType } = ensureManualSave(
      save.manuals,
      save.activeManualIdByType,
    )
    const nextActive = {
      ...activeManualIdByType,
      [draft.weapon.type]: draft.manualId,
    }

    void updateSave({
      ...save,
      manuals,
      activeManualIdByType: nextActive,
      daily: {
        ...save.daily,
        drawnWeaponId: draft.weapon.id,
        allyGeneralId: draft.ally.id,
      },
    })
    setPhase('battle')
  }

  const selectRevealManual = (manualId: string) => {
    setDraft((current) => (current ? { ...current, manualId } : current))
  }

  const finishBattle = useCallback(
    (result: BattleResult, _playerCombatant: Combatant, _enemyCombatant: Combatant) => {
      const currentSave = saveRef.current
      if (!draft || !currentSave || settlingBattleRef.current) return
      settlingBattleRef.current = true

      const battleWeapon = draft.weapon
      const previousLevel = currentSave.player.level
      const player = applyExp(
        {
          ...currentSave.player,
          gold: currentSave.player.gold + result.rewards.gold,
        },
        result.rewards.exp,
      )

      const {
        weapons,
        outcome,
        activeWeaponId: storedId,
        weaponExpAwarded,
      } = resolveWeaponAfterBattle(
        player,
        currentSave.weapons,
        battleWeapon,
        result.rewards.weaponExp,
        draft.weaponSource,
      )

      const ensured = ensureManualSave(
        currentSave.manuals,
        currentSave.activeManualIdByType,
      )
      const manuals = applyManualInsight(
        ensured.manuals,
        draft.manualId,
        result.rewards.insight,
      )
      const activeManualIdByType = {
        ...ensured.activeManualIdByType,
        [battleWeapon.type]: draft.manualId,
      }
      const playerManual = resolveActiveManual(
        battleWeapon.type,
        manuals,
        activeManualIdByType,
      )

      const nextSave: GameSave = {
        ...currentSave,
        player,
        weapons,
        manuals,
        activeManualIdByType,
        activeWeaponId:
          draft.weaponSource === 'owned'
            ? battleWeapon.id
            : outcome.stored
              ? (currentSave.activeWeaponId ?? storedId)
              : currentSave.activeWeaponId,
        daily: {
          ...currentSave.daily,
          battleDone: false,
        },
      }

      void updateSave(nextSave, {
        sessionDate: currentSave.daily.date,
        allyGeneralId: draft.ally.id,
        enemyGeneralId: draft.enemy.id,
        playerWeaponId: battleWeapon.id,
        enemyWeaponId: draft.enemyWeapon.id,
        won: result.playerWon,
        expGain: result.rewards.exp,
        goldGain: result.rewards.gold,
        weaponExpGain: weaponExpAwarded,
        totalRounds: result.totalRounds,
      })

      setLastResult({
        result: {
          ...result,
          rewards: {
            ...result.rewards,
            weaponExp: weaponExpAwarded,
          },
        },
        ally: draft.ally,
        enemy: draft.enemy,
        weapon: outcome.stored ? outcome.weapon : battleWeapon,
        manualName: playerManual.def.name,
        storeOutcome: outcome,
        weaponExpAwarded,
        previousLevel,
        playerLevel: player.level,
      })
      setPhase('result')
    },
    [draft, updateSave],
  )

  const goHome = () => {
    settlingBattleRef.current = false
    setDraft(null)
    setPhase('home')
  }

  const handleReset = async () => {
    if (!playerId) return
    try {
      const fresh = await resetGame(playerId)
      setSave(fresh)
      setDraft(null)
      setLastResult(null)
      setPhase('home')
      setLoadError(null)
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : '重置失败')
    }
  }

  if (loading) {
    return (
      <main className="app-shell app-shell--loading">
        <p className="app-loading">载入仙兵图录……</p>
      </main>
    )
  }

  if (needsLogin || !save || !playerId || !email) {
    return (
      <main className="app-shell">
        <LoginGate
          busy={loginBusy}
          error={loadError}
          legacyHint={Boolean(legacyBindId)}
          onLogin={(value) => void handleLogin(value)}
        />
      </main>
    )
  }

  if (phase === 'weapon_choice') {
    return (
      <WeaponChoiceScreen
        weapons={save.weapons}
        activeWeaponId={save.activeWeaponId}
        playerLevel={save.player.level}
        onFortuneMatch={() => beginFortuneMatch(save)}
        onOwnedMatch={(id) => beginOwnedMatch(save, id)}
        onBack={goHome}
      />
    )
  }

  if (phase === 'fortune' && draft) {
    return <FortuneDraw level={draft.fortune} onContinue={continueAfterFortune} />
  }

  if (phase === 'weapon' && draft) {
    return (
      <WeaponDraw
        weapon={draft.weapon}
        fortune={draft.fortune}
        playerLevel={save.player.level}
        onContinue={continueToReveal}
      />
    )
  }

  if (phase === 'reveal' && draft) {
    const { manuals } = ensureManualSave(save.manuals, save.activeManualIdByType)
    return (
      <GeneralReveal
        ally={draft.ally}
        enemy={draft.enemy}
        allyWeapon={draft.weapon}
        enemyWeapon={draft.enemyWeapon}
        manuals={manuals}
        selectedManualId={draft.manualId}
        onSelectManual={selectRevealManual}
        onContinue={continueToBattle}
      />
    )
  }

  if (phase === 'battle' && draft) {
    const playerManual = resolveActiveManual(
      draft.weapon.type,
      save.manuals,
      { ...save.activeManualIdByType, [draft.weapon.type]: draft.manualId },
    )
    const enemyManual = {
      def: getFoundationManual(draft.enemyWeapon.type),
      owned: createFoundationOwned(draft.enemyWeapon.type),
    }
    return (
      <BattleScreen
        playerStats={save.player}
        ally={draft.ally}
        enemy={draft.enemy}
        playerWeapon={draft.weapon}
        enemyWeapon={draft.enemyWeapon}
        playerManual={playerManual}
        enemyManual={enemyManual}
        onComplete={finishBattle}
      />
    )
  }

  if (phase === 'result' && lastResult) {
    return (
      <ResultScreen
        won={lastResult.result.playerWon}
        ally={lastResult.ally}
        enemy={lastResult.enemy}
        weapon={lastResult.weapon}
        manualName={lastResult.manualName}
        rewards={lastResult.result.rewards}
        storeOutcome={lastResult.storeOutcome}
        playerLevel={lastResult.playerLevel}
        previousLevel={lastResult.previousLevel}
        onHome={goHome}
      />
    )
  }

  return (
    <main className="app-shell">
      <HomeScreen
        playerId={playerId}
        email={email}
        player={save.player}
        weapons={save.weapons}
        manuals={save.manuals}
        activeManualIdByType={save.activeManualIdByType}
        activeWeaponId={save.activeWeaponId}
        todayFortune={save.daily.fortune}
        canStartDaily={canStartDaily}
        borrowingFortune={borrowingFortune}
        onStartDaily={startDaily}
        onBorrowFortune={borrowFortune}
        onSelectWeapon={(id) => void updateSave({ ...save, activeWeaponId: id })}
        onReset={() => void handleReset()}
        onLogout={handleLogout}
      />
    </main>
  )
}
