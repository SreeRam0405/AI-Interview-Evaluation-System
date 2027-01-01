import { Braces, Database, BookOpen } from "lucide-react";
export default function SubjectIcon({ name }) {
  const Icon = /sql|database|dbms/i.test(name)
    ? Database
    : /python|java|code/i.test(name)
      ? Braces
      : BookOpen;
  return (
    <span className="subject-icon">
      <Icon size={21} />
    </span>
  );
}
