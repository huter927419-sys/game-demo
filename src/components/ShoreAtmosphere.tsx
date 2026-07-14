/** 仙雾氛围层 — 冷青薄雾，避免暖黄斑块抢戏 */
export function ShoreAtmosphere() {
  return (
    <div className="shore-atmosphere" aria-hidden="true">
      <div className="shore-atmosphere__sky" />
      <div className="shore-atmosphere__mist shore-atmosphere__mist--a" />
      <div className="shore-atmosphere__mist shore-atmosphere__mist--b" />
      <img
        className="shore-atmosphere__mist-art shore-atmosphere__mist-art--a"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        width={768}
        height={512}
        decoding="async"
      />
      <img
        className="shore-atmosphere__mist-art shore-atmosphere__mist-art--b"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        width={768}
        height={512}
        decoding="async"
      />
      <img
        className="shore-atmosphere__mountains-art"
        src="/assets/atmosphere/mountains-soft.png"
        alt=""
        width={768}
        height={512}
        decoding="async"
      />
      <div className="shore-atmosphere__veil" />
      <img
        className="shore-atmosphere__corner shore-atmosphere__corner--bl"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        width={256}
        height={256}
        decoding="async"
      />
    </div>
  )
}
