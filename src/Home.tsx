import CourseDisplay from "./CourseDisplay";
import InputHandler from "./InputHandler";

const Home = () => {
    return (
        <div>

            <header className="py-16 px-6 mb-8 bg-gradient-to-b from-blue-600 to-sky-500 text-white shadow-sm">
                <div className="container mx-auto">
                    <div className="text-center">
                        <h1 className="text-4xl sm:text-5xl font-bold">
                            Was that course{" "}
                            <span className="px-1 italic text-transparent bg-clip-text bg-gradient-to-r from-lime-200 via-yellow-200 to-orange-300 drop-shadow-lg">
                                good
                            </span>
                            ?
                        </h1>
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

            <div className="flex flex-col items-stretch gap-8 px-4 py-10 sm:flex-row sm:flex-wrap sm:justify-center sm:px-12">

                <InputHandler />

                <CourseDisplay />
            </div>
        </div >
    );
};

export default Home;
