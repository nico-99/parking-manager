import React from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { Input } from "../components/Input";
import { Button } from "../components/Button";

export function Login() {
  const nav = useNavigate();
  const [email, setEmail] = React.useState("operator@demo.com");
  const [password, setPassword] = React.useState("1234");
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const s = api.auth.getSession();
    if (s) nav("/dashboard", { replace: true });
  }, [nav]);

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="mx-auto mt-20 max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4">
          <div className="text-xl font-semibold text-slate-900">Panel Control</div>
          <div className="text-sm text-slate-600">Login (mock)</div>
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setLoading(true);
            try {
              api.auth.login(email, password);
              toast.success("Sesión iniciada");
              nav("/dashboard", { replace: true });
            } catch (err: any) {
              toast.error(err?.message ?? "Error");
            } finally {
              setLoading(false);
            }
          }}
        >
          <Input label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <Button className="w-full" type="submit" disabled={loading}>
            Entrar
          </Button>

          <div className="text-xs text-slate-500">
            Tip: emails con “owner” o “manager” en el texto asignan rol distinto. Si no, queda “operator”.
          </div>
        </form>
      </div>
    </div>
  );
}
