import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./App.css";
import { createContext, useState, useEffect } from "react";

export const UserContext = createContext();

function Root() {

    const [users, setUsers] = useState([]);
    const [count, setCount] = useState(0);

    const [skip, setSkip] = useState(0);
    const [loading, setLoading] = useState(false);
    const [hasMore, setHasMore] = useState(true);

    const fetchUsers = async () => {

        if (loading || !hasMore) return;

        setLoading(true);

        try {
            const res = await fetch(
                `https://dummyjson.com/users?limit=10&skip=${skip}`
            );

            const data = await res.json();

            setUsers(prev => [...prev, ...data.users]);
            setSkip(prev => prev + 10);
            setHasMore(skip + 10 < data.total);

        } catch (err) {
            console.error(err);
        }

        setLoading(false);
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    return (
        <UserContext.Provider value={{
            users, count, setCount, fetchUsers, loading, hasMore
        }}>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <button className="button" onClick={() => setCount(prev => prev + 1)}>+</button>
                <button className="button" onClick={() => setCount(prev => prev - 1)}>-</button>
                <button className="button" onClick={() => setCount(0)}>0</button>
            </div>

            <App />

        </UserContext.Provider>
    );
}

ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
        <Root />
    </React.StrictMode>
);