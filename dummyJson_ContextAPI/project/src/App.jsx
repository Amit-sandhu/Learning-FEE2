import React, { useContext, useEffect, useRef } from "react";
import { UserContext } from "./main";

function App() {

    const { users, count, fetchUsers, loading, hasMore } = useContext(UserContext);

    const observer = useRef();

    const lastUser = useRef();

    useEffect(() => {

        observer.current?.disconnect();

        if (loading || !hasMore) return;

        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting) {
                fetchUsers();
            }
        });

        if (lastUser.current) {
            observer.current.observe(lastUser.current);
        }

        return () => observer.current?.disconnect();

    }, [users, loading, hasMore]);

    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div>
                <h1>Usernames</h1>

                <div id="count">Count : {count}</div>

                <br />

                {users.map((user, index) => (
                    <div
                        key={user.id}
                        ref={index === users.length - 1 ? lastUser : null}
                        style={{ display: 'flex', gap: '20px' }}
                    >
                        <div>{user.firstName} {user.lastName}</div>
                        <div>Age: {user.age}</div>
                    </div>
                ))}

                {loading && <p>Loading...</p>}

                {!hasMore && <p>No more users!</p>}
            </div>
        </div>
    );
}

export default App;