import DefaultWorkspace from "./workspaces/default/DefaultWorkspace.jsx";
import BlogWorkspace from "./workspaces/blog/BlogWorkspace.jsx";
import ProfilePage from "./components/profile/ProfilePage.jsx";
import LoginPage from "./components/auth/LoginPage.jsx";
import SignupPage from "./components/auth/SignupPage.jsx";

export default function App() {
  const path = window.location.pathname;
  if (path === "/signup") return <SignupPage />;
  if (path === "/profile" || path.startsWith("/profile/")) return <ProfilePage />;
  if (path === "/blog" || path.startsWith("/blog/")) return <BlogWorkspace />;
  if (path === "/workspace" || path === "/workspace/default") return <DefaultWorkspace />;
  return <LoginPage />;
}
