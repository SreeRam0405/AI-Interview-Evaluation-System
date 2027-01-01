import { useParams } from "react-router-dom";
import { useResource } from "../useResource";
import { Button, Skeleton, Alert } from "./ui";

export default function SessionLoader({ children }) {
  const { id } = useParams();
  const { data, error, retry } = useResource(
    "/api/sessions/" + encodeURIComponent(id),
  );
  if (error)
    return (
      <main className="page space-y-5">
        <Alert retry={retry}>{error}</Alert>
        <Button to="/dashboard">Back to dashboard</Button>
      </main>
    );
  if (!data)
    return (
      <main className="page space-y-5" role="status">
        <span className="sr-only">Loading interview</span>
        <Skeleton className="h-14" />
        <Skeleton className="h-60" />
      </main>
    );
  return children(data);
}
