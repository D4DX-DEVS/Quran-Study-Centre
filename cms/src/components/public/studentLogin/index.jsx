import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchLogin, clearLoginSession } from "../../../store/actions/login";
import withLayout from "../layout";
import { projectSettings } from "../../project/brand/project";
import { postData } from "../../../backend/api";
import { getDefaultMenuPath } from "../../../menuSections";
import { usePageSeo } from "../../../utils/seo";
import LoginShell, { LoginOptions, LoginRegister } from "../login/LoginShell";

const StudentLogin = (props) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.login);
  const [mobile, setMobile] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPin, setShowPin] = useState(false);

  usePageSeo({ title: `Student Login - ${projectSettings.title}`, noindex: true });

  useEffect(() => {
    if (user.data?.token) {
      navigate(getDefaultMenuPath(user.data?.menu ?? []), { replace: true });
    }
    if (user.error !== null) {
      dispatch(clearLoginSession());
    }
  }, [user.data?.token, user.data?.menu, user.error, navigate, dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!mobile || mobile.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!pin || pin.length !== 4) {
      setError("Please enter your 4-digit PIN.");
      return;
    }

    setLoading(true);
    try {
      const response = await postData({ mobile, pin }, "auth/student-login");
      if (response.status === 200) {
        if (response.data.success) {
          dispatch(fetchLogin({ mobile, pin }, response));
        } else {
          setError(response.data.message || "Login failed.");
        }
      } else {
        setError("Something went wrong. Please try again.");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginShell role="student" headerProps={props}>
      <form className="qsc-login-form" onSubmit={handleSubmit}>
        <div className="qsc-login-field">
          <label htmlFor="student-mobile">Mobile number</label>
          <input
            id="student-mobile"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
            placeholder="Enter 10-digit mobile number"
            autoComplete="tel-national"
            autoFocus
          />
        </div>

        <div className="qsc-login-field">
          <label htmlFor="student-pin">Password</label>
          <div className="qsc-login-password">
            <input
              id="student-pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="4-digit PIN"
              aria-describedby="student-pin-hint"
            />
            <button type="button" className="qsc-login-show" onClick={() => setShowPin((current) => !current)} aria-label={showPin ? "Hide password" : "Show password"} aria-pressed={showPin}>
              {showPin ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <LoginOptions forgotLabel="Forgot password?" forgotMessage="Ask your study centre coordinator to reset your password." />

        {error && (
          <div className="qsc-login-alert" role="alert">
            <span>{error}</span>
          </div>
        )}

        <button type="submit" className="qsc-login-submit" disabled={loading} aria-busy={loading}>
          {loading && <span className="qsc-login-spinner" aria-hidden="true" />}
          {loading ? "Signing in..." : "Login"}
        </button>
      </form>
      <LoginRegister />
    </LoginShell>
  );
};

export default withLayout(StudentLogin);
