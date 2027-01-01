
import { Navigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "../auth-context";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app-bg text-app-text">
        <div
          role="status"
          className="flex flex-col items-center gap-3"
        >
          <LoaderCircle
            size={36}
            className="animate-spin text-app-primary-text motion-reduce:animate-none"
            aria-hidden="true"
          />

          <p className="text-sm font-medium text-app-subtext">
            Loading...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
