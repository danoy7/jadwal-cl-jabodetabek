// Perkiraan posisi KA menurut jadwal (bukan GPS): KA berada di antara dua perhentian
// dan posisinya dihitung linear dari jam berangkat dan jam tiba.
export function positions(trips, n) {
  const out = [];
  for (const t of trips) {
    const s = t.st.filter((z) => z[1] != null);
    if (n < s[0][1] || n > s[s.length - 1][1]) continue;
    let k = 0;
    while (k < s.length - 2 && s[k + 1][1] <= n) k++;
    const [a, m0] = s[k];
    const [b, m1] = s[k + 1];
    const at = n <= m0 ? a : n >= m1 ? b : null;
    out.push({
      t,
      a,
      b,
      f: m1 > m0 ? Math.min(1, Math.max(0, (n - m0) / (m1 - m0))) : 0,
      at,
      next: n >= m1 && k + 2 < s.length ? s[k + 2] : s[k + 1],
    });
  }
  return out;
}
