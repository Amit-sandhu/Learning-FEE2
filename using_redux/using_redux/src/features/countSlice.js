import { createSlice } from "@reduxjs/toolkit"

const initialState = {
    count: 0
}

const CounterSlice = createSlice({
    name: "counter",
    initialState: initialState,

    reduces: {
        increment: (state) => {
            state.count += 1;
        },

        decrement: (state) => {
            state.count -= 1;
        },

        reset: (state) => {
            state.count = 0;
        }
    }
})

export { increment, decrement, reset };
CounterSlice.actions;
export default CounterSlice.reducer;