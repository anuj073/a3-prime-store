export function exportCsv(name: string, rows: (number | string | null)[][]) {
  function encode(cell: number | string | null) {
    const text = String(cell ?? "");
    const safe =
      typeof cell === "string" && /^[\s\u0000-\u001f]*[=+@-]/.test(text)
        ? "'" + text
        : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const csv = rows.map((row) => row.map(encode).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
