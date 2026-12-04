import Shell from "./shell";

export const metadata = { title: "UniQ Teacher Portal" };

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
