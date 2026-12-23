/** Draws fractions such as 3/4 or π/2 the way they look in a school book. */
export function MathText({ children }: { children: string }) {
  return children.split(/([\dπx]+\/(?:\d+|x))/).map((part, i) => {
    if (i % 2 === 0) return part
    const [top, bottom] = part.split('/')
    return (
      <span className="frac" key={i}>
        <span>{top}</span><span className="sr-only">/</span><span>{bottom}</span>
      </span>
    )
  })
}
