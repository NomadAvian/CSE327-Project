import DemoWorkspace from "./components/workspace/DemoWorkspace.jsx";
import LoginPage from "./components/auth/LoginPage.jsx";
import SignupPage from "./components/auth/SignupPage.jsx";

export default function App() {
  const path = window.location.pathname;
  if (path === "/signup") return <SignupPage />;
  if (path !== "/demo") return <LoginPage />;
  return <DemoWorkspace />;
}
