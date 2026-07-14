/** @deprecated 仅保留 playerId；完整存档已迁移至 SQLite API */
export function clearLegacyFullSave(): void {
  localStorage.removeItem('immortal-arms-save-v1')
}
