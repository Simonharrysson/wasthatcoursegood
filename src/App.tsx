import { Route, Routes } from "react-router-dom";
import PlanningTool from "./PlanningTool";
import Home from "./Home";
import Layout from "./Layout";
import { Analytics } from "@vercel/analytics/react";

export default function App() {
  return (
    <>
      <Analytics />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="plan" element={<PlanningTool />} />
        </Route>
      </Routes>
    </>
  )
}
