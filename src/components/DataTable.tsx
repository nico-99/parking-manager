import React from "react";
import { Button } from "./Button";

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
};

export function DataTable<T>(props: {
  columns: Column<T>[];
  rows: T[];
  pageSize?: number;
  emptyText?: string;
}) {
  const pageSize = Math.min(200, Math.max(5, props.pageSize ?? 20));
  const [page, setPage] = React.useState(1);

  const totalPages = Math.max(1, Math.ceil(props.rows.length / pageSize));
  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const start = (page - 1) * pageSize;
  const sliced = props.rows.slice(start, start + pageSize);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="max-h-[60vh] overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-white shadow-sm">
            <tr className="border-b">
              {props.columns.map((c) => (
                <th key={c.key} className={`px-3 py-2 text-left text-xs font-semibold text-slate-600 ${c.className ?? ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sliced.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-center text-slate-500" colSpan={props.columns.length}>
                  {props.emptyText ?? "Sin datos"}
                </td>
              </tr>
            ) : (
              sliced.map((row, idx) => (
                <tr key={idx} className="border-b last:border-b-0">
                  {props.columns.map((c) => (
                    <td key={c.key} className="px-3 py-2 align-top text-slate-800">
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-slate-600">
        <div>
          Mostrando {props.rows.length === 0 ? 0 : start + 1}–{Math.min(start + pageSize, props.rows.length)} de {props.rows.length}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setPage(1)} disabled={page === 1}>
            «
          </Button>
          <Button variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            ‹
          </Button>
          <div>
            Página {page} / {totalPages}
          </div>
          <Button variant="secondary" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
            ›
          </Button>
          <Button variant="secondary" onClick={() => setPage(totalPages)} disabled={page === totalPages}>
            »
          </Button>
        </div>
      </div>
    </div>
  );
}
