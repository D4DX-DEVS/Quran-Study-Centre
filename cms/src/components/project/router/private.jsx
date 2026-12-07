import { Route } from "react-router-dom";
import ExamConsolidationByCentre from "../pages/examConsolidationByCentre/index.jsx";
import ResultConsolidationReport from "../pages/resultConsolidationReport/index.jsx";

const CustomPrivateRoute = () => [
  // <Route key="landing-page" path="/landing-page/:id" element={<Landing key={"landing-page"}/>} />
  <Route key="exam-consolidation-by-centre" path="/exam-consolidation-by-centre" element={<ExamConsolidationByCentre />} />,
  // Result section: consolidation counted over candidates who wrote the exam (Task #8).
  <Route key="result-consolidation-report" path="/result-consolidation-report" element={<ResultConsolidationReport />} />,
];
export default CustomPrivateRoute;
