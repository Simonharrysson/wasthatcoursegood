import CourseDisplay from "./CourseDisplay";
import InputHandler from "./InputHandler";


export default function App() {
  return (
    <>
      <div className="max-w-xl mx-auto p-6">
        <InputHandler />
        <CourseDisplay />
      </div>
    </>
  )
}
