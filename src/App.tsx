import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./landing/Landing";
import { Workspace } from "./workspace/Workspace";

export default function App(): JSX.Element {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/app" element={<Workspace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
