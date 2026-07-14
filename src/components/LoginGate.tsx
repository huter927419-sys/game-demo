import { useState, type FormEvent } from 'react'
import { BrandLogo } from './BrandLogo'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface LoginGateProps {
  busy?: boolean
  error?: string | null
  /** 旧匿名档待绑定 */
  legacyHint?: boolean
  onLogin: (email: string) => void
}

export function LoginGate({ busy, error, legacyHint, onLogin }: LoginGateProps) {
  const [email, setEmail] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || busy) return
    onLogin(email.trim())
  }

  return (
    <section className="screen login-gate">
      <ShoreAtmosphere />
      <div className="login-gate__card">
        <BrandLogo size="hero" withTitle tagline="一邮一缘 · 各修其道" />
        <p className="login-gate__lead">
          {legacyHint
            ? '检测到本机旧档。输入邮箱以绑定，或换邮箱开启新缘。'
            : '输入邮箱开启仙缘。每位道友存档独立，战绩互不相扰。'}
        </p>

        <form className="login-gate__form" onSubmit={submit}>
          <label className="login-gate__label" htmlFor="login-email">
            邮箱
          </label>
          <input
            id="login-email"
            className="login-gate__input"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@example.com"
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {error ? <p className="login-gate__error">{error}</p> : null}
          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? '开缘中……' : legacyHint ? '绑定并进入' : '进入演武'}
          </button>
        </form>
      </div>
    </section>
  )
}
