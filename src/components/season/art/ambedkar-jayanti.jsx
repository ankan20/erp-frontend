import { tone } from "../tone";
const Page = ({ c }) => <g><path d="M16 8Q9 4 2 7v18q7-3 14 1 7-4 14-1V7q-7-3-14 1z" fill={tone(c)} /><path d="M16 8v18M5 12q4-1 8 1M5 17q4-1 8 1M19 13q4-2 8-1M19 18q4-2 8-1" stroke="#0a2a6e" strokeWidth="1" fill="none" /></g>;
const art = {
  Load: () => (
    <g><path d="M60 40Q36 24 6 32v64q28-8 54 8 26-16 54-8V32q-30-8-54 8z" fill={tone("#ffffff")} /><path d="M60 40v64" stroke="#9ccaf5" strokeWidth="3" /><path d="M16 46q18-3 34 6M16 60q18-3 34 6M16 74q18-3 34 6M70 52q16-9 34-6M70 66q16-9 34-6M70 80q16-9 34-6" stroke="#1f5fc0" strokeWidth="3" fill="none" /></g>
  ),
  sprites: [<Page key="a" c="#ffffff" />, <Page key="b" c="#ffe9a8" />],
};
export default art;
