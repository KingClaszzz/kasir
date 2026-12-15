// The Kasir mark, a receipt slip, built as a stack of layers so it has real thickness in 3D.
// Tilt comes from --px/--py (-1..1) set by an ancestor, a full turn from --spin.
export default function Logo3D({ size = 28, layers = 6, big = false }: { size?: number; layers?: number; big?: boolean }) {
  return (
    <span className={big ? "logo3d big" : "logo3d"} style={{ "--w": `${size}px`, "--step": `${(size / 28).toFixed(2)}px` } as React.CSSProperties} aria-hidden="true">
      <span className="logo3d-spin">
        <span className="logo3d-body">
          {Array.from({ length: layers }, (_, i) => <i key={i} className="logo3d-layer" style={{ "--i": i + 1 } as React.CSSProperties} />)}
          <i className="logo3d-face">{big && <><b /><b /><b /></>}</i>
        </span>
      </span>
    </span>
  );
}
