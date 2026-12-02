import CodeEditor from "./components/editor/editor";
import LoginPage from "./components/auth/LoginPage.jsx";
import SignupPage from "./components/auth/SignupPage.jsx";

export default function App() {
  const path = window.location.pathname;

  if (path === "/signup") return <SignupPage />;
  if (path !== "/demo") return <LoginPage />;

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Notes">
        <a className="brand" href="/">Andesite</a>
        <p className="sidebar-caption">Demo workspace</p>
        <section className="sidebar-notes" aria-labelledby="sidebar-notes-title">
          <h2 className="sidebar-section-title" id="sidebar-notes-title">Notes</h2>
          <p className="note-list-item" aria-current="page">Welcome</p>
        </section>
      </aside>

      <main className="workspace" aria-label="Workspace">
        <CodeEditor />
      </main>
    </div>
  );
}
