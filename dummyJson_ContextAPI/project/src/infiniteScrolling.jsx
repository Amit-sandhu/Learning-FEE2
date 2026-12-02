import React, { useEffect, useState } from 'react';

const InfiniteScrolling = () => {

    const [users, setUsers] = useState([]);
    const [skip, setSkip] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(false);

    const limit = 10;

    const fetchUsers = async () => {

        if (loading || !hasMore) return;

        setLoading(true);

        try {
            const response = await fetch(
                `https://dummyjson.com/users?limit=${limit}&skip=${skip}&select=firstName,age`
            );

            const data = await response.json();

            setUsers(prev => [...prev, ...data.users]);

            setSkip(prev => prev + limit);

            setHasMore(skip + limit < data.total);

        } catch (error) {
            console.error(error);
        }

        setLoading(false);
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    return (
        <div>
            <h1>Infinite Scrolling</h1>

            {users.map(user => (
                <div key={user.id}>
                    <h3>{user.firstName}</h3>
                    <p>Age: {user.age}</p>
                    <hr />
                </div>
            ))}

            {hasMore && (
                <button onClick={fetchUsers} disabled={loading}>
                    {loading ? "Loading..." : "Load More"}
                </button>
            )}

            {!hasMore && <p>No more users!</p>}
        </div>
    );
};

export default InfiniteScrolling;