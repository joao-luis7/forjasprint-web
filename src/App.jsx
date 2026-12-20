import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

function PaginaInicialTemporaria() {
  return (
    <main className="container-principal">
      <h1>ForjaSprint</h1>
      <p>Infraestrutura base pronta. Próximas entregas: Autenticação (PB-01), Cofre BYOK (PB-02) e Projetos (PB-03).</p>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PaginaInicialTemporaria />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
