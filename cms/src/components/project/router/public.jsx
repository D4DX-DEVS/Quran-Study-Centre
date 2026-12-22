import { Route } from "react-router-dom";
import Login from "../../public/login";
import StudentLogin from "../../public/studentLogin";
import QuestionPapersComponent from "../../public/landing/questionPapers";
import ModelQuestionsPage from "../../public/landing/modelQuestions";
import About from "../../public/landing/about/about";
// import ResultPublish from "../pages/resultPublish";
import Results from "../../public/landing/results";
import SyllabusPage from "../../public/landing/syllabus";
import VideosPage from "../../public/landing/videos";
import Leadership from "../../public/landing/leadership/leadership";
import Coordinators from "../../public/landing/coordinators/coordinators";
// FR-09: Aayath Darse Quran and QSPOT with their coordinators.
import AlliedInitiatives from "../../public/landing/allied/alliedInitiatives";
// Contact Us: office address and map.
import Contact from "../../public/landing/contact/contact";

const CustomPublicRoute = () => [<Route key="landing-page" path="/admin" element={<Login key={"landing-page"} />} />, <Route key="student-login" path="/student" element={<StudentLogin key={"student-login"} />} />, <Route key="question-bank" path="/question-bank" element={<QuestionPapersComponent key={"question-bank"} />} />, <Route key="question-papers" path="/question-papers" element={<QuestionPapersComponent key={"question-papers"} />} />, <Route key="model-questions" path="/model-questions" element={<ModelQuestionsPage key={"model-questions"} />} />, <Route key="about-us" path="/about-us" element={<About key={"about-us"} />} />, <Route key="result" path="/result" element={<Results key={"result"} />} />, <Route key="syllabus" path="/syllabus" element={<SyllabusPage key={"syllabus"} />} />, <Route key="videos" path="/videos" element={<VideosPage key={"videos"} />} />, <Route key="leadership" path="/leadership" element={<Leadership key={"leadership"} />} />, <Route key="coordinators" path="/coordinators" element={<Coordinators key={"coordinators"} />} />, <Route key="allied-initiatives" path="/allied-initiatives" element={<AlliedInitiatives key={"allied-initiatives"} />} />, <Route key="contact" path="/contact" element={<Contact key={"contact"} />} />];

export default CustomPublicRoute;
