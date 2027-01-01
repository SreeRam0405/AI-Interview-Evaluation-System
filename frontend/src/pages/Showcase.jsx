import { useState } from "react";
import { History, Star } from "lucide-react";
import {
  Button,
  IconButton,
  Input,
  PasswordInput,
  Select,
  Textarea,
  Card,
  Spinner,
  Badge,
  EmptyState,
  Alert,
  Modal,
  Dropdown,
  Avatar,
  Tooltip,
  StatisticCard,
  Skeleton,
  ProgressBar,
  Tabs,
} from "../components/ui";
import { ThemeToggle } from "../components/ThemeToggle";
export default function Showcase() {
  const [open, setOpen] = useState(false);
  return (
    <main className="max-w-4xl mx-auto p-6 grid gap-5">
      <h1 className="text-2xl font-bold">Component library</h1>
      <ThemeToggle />
      <Card className="p-6 grid sm:grid-cols-2 gap-5">
        <Input label="Name" />
        <PasswordInput />
        <Select label="Subject">
          <option>Python</option>
        </Select>
        <Textarea label="Answer" />
        <div className="flex gap-2 items-center">
          <Button onClick={() => setOpen(true)}>Open dialog</Button>
          <Tooltip label="Favorite">
            <IconButton label="Favorite">
              <Star />
            </IconButton>
          </Tooltip>
          <Spinner />
        </div>
        <div className="flex gap-3 items-center">
          <Button loading>Saving</Button>
          <Button disabled variant="outline">
            Disabled
          </Button>
          <Badge tone="easy">Easy</Badge>
        </div>
        <Alert>Example error</Alert>
        <Skeleton className="h-12" />
        <StatisticCard icon={History} label="Sessions" value={2}>
          <ProgressBar value={50} label="Progress" />
        </StatisticCard>
        <Tabs
          label="Views"
          items={[
            { label: "Practice", content: "Topics" },
            { label: "History", content: "Sessions" },
          ]}
        />
        <Dropdown label="Profile" trigger={<Avatar name="Sample user" />}>
          <Button>Log out</Button>
        </Dropdown>
        <EmptyState title="No sessions" />
      </Card>
      <Modal title="Test dialog" open={open} onClose={() => setOpen(false)}>
        <Button onClick={() => setOpen(false)}>Done</Button>
      </Modal>
    </main>
  );
}
