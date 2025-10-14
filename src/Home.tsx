import CourseDisplay from "./CourseDisplay";
import InputHandler from "./InputHandler";

const Home = () => {
    return (
        <div>

            <header className="py-16 px-6 mb-8 bg-gradient-to-b from-blue-600 to-sky-500 text-white shadow-sm">
                <div className="container mx-auto">
                    <div className="text-center">
                        <h1 className="text-4xl sm:text-5xl font-bold">Was that course good?</h1>
                        <p className="mt-3 text-lg opacity-95">
                            Dela med dig av dina erfarenheter från kurser du läst på LiU.
                        </p>
                        <p className="mt-6 text-sm opacity-90">
                            hälsningar
                            <br />
                            en förvirrad masterstudent
                        </p>
                    </div>
                </div>
            </header>

            <div className="flex gap-3 flex-col sm:flex-row sm:justify-center flex-wrap m-8">

                <InputHandler />
                <CourseDisplay />
            </div>
        </div >
    );
};

export default Home;