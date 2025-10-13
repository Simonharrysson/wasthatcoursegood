import { NavLink, Outlet } from "react-router-dom";

export default function Layout() {
    const linkBase =
        "px-3 rounded-md text-sm font-medium transition";
    return (
        // make the nav bar sticky
        <div className="min-h-screen bg-slate-50 text-neutral-700">
            <header className="border-b bg-white border-neutral-800 sticky top-0 z-10">
                <nav className="mx-auto max-w-5xl flex items-center gap-2 p-3">
                    <NavLink
                        to="/"
                        className={({ isActive }) =>
                            `${linkBase} ${isActive ? "bg-neutral-100" : "hover:bg-neutral-300"}`
                        }
                    >
                        Home
                    </NavLink>
                    <NavLink
                        to="/plan"
                        className={({ isActive }) =>
                            `${linkBase} ${isActive ? "bg-neutral-100" : "hover:bg-neutral-300"}`
                        }
                    >
                        Plan
                    </NavLink>
                </nav>
            </header>
            <Outlet />
        </div>
    );
}
