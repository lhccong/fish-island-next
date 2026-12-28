// Original pixel illustration for the first coastal settlement.
export function Camp() {
  return (
    <svg width="212" height="114" viewBox="0 0 106 57" aria-hidden shapeRendering="crispEdges">
      <path fill="#83a24b" d="M4 29h20v4H4zM33 30h44v5H33zM79 35h25v5H79zM16 50h25v4H16z" />
      <path fill="#bd9251" d="M30 31h42v4h-9v3H49v3H36v4H23v-3h10v-5h10v-3H30z" />
      <path fill="#efd381" d="M32 31h38v3H53v3H40v3h-6v-2h4v-3h6v-2H32z" />
      <path fill="#6d472c" d="M40 7h18v3h3v4h3v4h3v5h3v5h3v4H27v-4h3v-5h3v-5h3v-5h4z" />
      <path fill="#f7e5b2" d="M42 9h15v2h2v4h3v4h3v5h3v5H30v-2h2v-5h3v-4h3v-5h4z" />
      <path
        fill="#cc6236"
        d="M42 9h7v4h3v5h3v5h3v6h-6v-5h-3v-5h-3v-5h-4zM55 9h2v2h2v4h3v4h3v5h3v5h-4v-5h-3v-4h-3v-4h-3z"
      />
      <path fill="#80522c" d="M41 15h2v4h2v4h2v8H36v-6h2v-5h3zM49 1h1v7h-1z" />
      <path fill="#443e33" d="M41 21h2v4h2v6h-6v-6h2z" />
      <path fill="#2c8c92" d="M50 1h9v2h-2v2h-7z" />
      {[5, 14, 82, 91].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' ' + [13, 6, 18, 11][i] + ')'}>
          <path fill="#875330" d="M5 14h3v11H5z" />
          <path fill="#326846" d="M4 0h5v3h2v4h2v4h-2v2h3v5H0v-5h2v-2H0V7h2V3h2z" />
          <path fill="#61a948" d="M4 1h4v3h2v4h1v2H2V7h1V4h1zM3 11h5v2h2v3H1v-3h2z" />
          <path fill="#b0d857" d="M4 2h3v2H5v4H3V5h1zM3 12h3v2H3z" />
        </g>
      ))}
      <path fill="#8d552a" d="M8 43h23v9H8zM62 42h10v8H62zM73 44h8v6h-8z" />
      <path fill="#df9946" d="M63 43h8v2h-8zM74 45h6v2h-6zM9 44h21v2H9zM9 48h21v2H9z" />
      {[10, 14, 18, 22, 26].map((x) => (
        <path key={x} fill="#fbe476" d={'M' + x + ' 40h2v5h-2zM' + x + ' 46h2v4h-2z'} />
      ))}
      <path fill="#68462b" d="M43 49h11v2H43z" />
      <path fill="#f57030" d="M45 45h2v-4h2v3h2v2h1v3h-7z" />
      <path fill="#ffeb7c" d="M47 46h3v3h-3z" />
    </svg>
  );
}
