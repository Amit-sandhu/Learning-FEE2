import React, { useContext } from "react";
import { UserContext } from "./main";

function App() {

    const { users, loading } = useContext(UserContext);

    return (
	<div style = {{display:'flex',alignItems:'center',justifyContent:'center'}}>
        <div>
        <h1>Usernames</h1>
            {users.map(user => (
                <div style = {{display:'flex'}}>
                    <div>{user.firstName} {user.lastName}</div>
                    <div>Age: {user.age}</div>
		    <div style = {{height:'30px'}}></div>
                </div>
            ))}
        </div>
	</div>
    );
}

export default App;