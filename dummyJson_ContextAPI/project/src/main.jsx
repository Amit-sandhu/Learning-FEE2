import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

import { createContext, useState, useEffect } from "react";

export const UserContext = createContext();

function Root() {

    const [users, setUsers] = useState([]);

    useEffect(() => {
        fetch("https://dummyjson.com/users")
            .then(res => res.json())
            .then(data => {
                setUsers(data.users);
            })
            .catch(err => {
                console.error(err);
            });
    }, []);

    return (
        <UserContext.Provider value={{users}}>
            <App />
        </UserContext.Provider>
    );
}

ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
        <Root />
    </React.StrictMode>
);