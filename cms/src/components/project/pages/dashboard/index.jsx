import React from "react";
import { NAVY_LINK_BTN } from "../../../core/navyButton";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import withLayout from "../../../core/layout";
import { Container } from "../../../core/layout/styels";
import StatsRow from "../../../core/dashboard/statsrow";
import AnalyticsCard from "../../../core/dashboard/analyticscard";
import QuickActions from "../../../core/dashboard/quickactions";
import RecentSyllabus from "../../../core/dashboard/recentsyllabus";
import RecentActivities from "../../../core/dashboard/recentactivities";
import { findMenuLink, dispatchMenuSelection } from "../../../core/dashboard/menuLinks";
import { useDispatch } from "react-redux";

const Dashboard = (props) => {
  const dispatch = useDispatch();
  const menu = props.user?.menu ?? [];
  const addSyllabusEntry = findMenuLink(menu, (label) => /syllabus/i.test(label));

  return (
    <Container className="noshadow">
      <div className="w-full bg-bg-weak p-4 sm:p-6 flex flex-col gap-5 sm:gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Dashboard</h1>
            <p className="text-sm text-text-sub mt-0.5">Overview of registrations, exams, syllabus and certificates.</p>
          </div>
          {addSyllabusEntry && (
            <Link
              to={addSyllabusEntry.path}
              onClick={() => dispatchMenuSelection(dispatch, addSyllabusEntry)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg ${NAVY_LINK_BTN} text-sm font-medium transition-colors`}
            >
              <Plus size={16} strokeWidth={2} />
              Add Syllabus
            </Link>
          )}
        </div>

        <StatsRow />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AnalyticsCard />
          <QuickActions menu={menu} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RecentSyllabus menu={menu} />
          <RecentActivities />
        </div>
      </div>
    </Container>
  );
};

export default withLayout(Dashboard);
