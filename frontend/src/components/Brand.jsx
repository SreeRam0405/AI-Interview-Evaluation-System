import { Link } from "react-router-dom";
export default function Brand({ compact }) {
  return (
    <Link className="brand" aria-label="AI Interview Evaluator" to="/">
      <img width="38" height="38" src="/favicon.svg" alt="" />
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
