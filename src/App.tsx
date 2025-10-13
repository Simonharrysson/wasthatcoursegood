import { Route, Routes } from "react-router-dom";
import PlanningTool from "./PlanningTool";
import Home from "./Home";
import Layout from "./Layout";


export default function App() {
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="plan" element={<PlanningTool />} />
        </Route>
      </Routes>
    </>
  )
}
