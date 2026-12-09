import DefaultWorkspace from "./workspaces/default/DefaultWorkspace.jsx";
import BlogWorkspace from "./workspaces/blog/BlogWorkspace.jsx";
import LoginPage from "./components/auth/LoginPage.jsx";
import SignupPage from "./components/auth/SignupPage.jsx";

export default function App() {
  const path = window.location.pathname;
  if (path === "/signup") return <SignupPage />;
  if (path === "/blog" || path.startsWith("/blog/")) return <BlogWorkspace />;
  if (path === "/workspace" || path === "/workspace/default") return <DefaultWorkspace />;
  return <LoginPage />;
}
