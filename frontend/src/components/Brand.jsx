import { Link } from "react-router-dom";
export default function Brand({ compact }) {
  return (
    <Link className="brand" aria-label="AI Interview Evaluator" to="/">
      <img width="40" height="40" src="/favicon.svg?v=2" alt="" />
      {!compact && (
        <span>
          AI Interview
          <br />
          Evaluator
        </span>
      )}
    </Link>
  );
}
