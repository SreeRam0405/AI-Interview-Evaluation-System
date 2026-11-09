
import { useEffect, useState } from "react";

export default function App() {
  const [status, setStatus] = useState("Checking backend...");

  useEffect(() => {
    fetch("http://localhost:8000/api/health")
      .then((r) => r.json())
      .then((d) =>
        setStatus(`Backend: ${d.status} | Database: ${d.database}`)
      )
      .catch(() => setStatus("Backend not reachable"));
  }, []);

  return (
  <h1 className="p-10 text-3xl font-bold text-indigo-600">
    {status}
  </h1>
);
}
