import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { clearLoginSession, fetchLogin } from "../../../store/actions/login";
import withLayout from "../layout";
import { AlertCircle } from "lucide-react";
import { postData } from "../../../backend/api";
import { getDefaultMenuPath } from "../../../menuSections";
import { usePageSeo } from "../../../utils/seo";
import LoginShell, { LoginOptions, LoginRegister } from "./LoginShell";

// Same rules the shared form engine enforced for this screen (email: required,
// 5-40 characters, standard address pattern; password: required), now applied here.
const EMAIL_PATTERN = /^[\w-.]+@([\w-]+\.)+[\w-]{2,4}$/;
const EMAIL_MIN = 5;
const EMAIL_MAX = 40;

const validateEmail = (value) => {
  if (!value) return "Email address is required.";
  if (value.length < EMAIL_MIN || !EMAIL_PATTERN.test(value)) return "Please provide a valid email address.";
  return "";
};
const validatePassword = (value) => (value ? "" : "Password is required.");

const CONNECTION_ERROR = "We couldn't reach the server. Please check your connection and try again.";

// The API answers a failed login with a plain message; show it in friendly words.
const friendlyLoginError = (message) => {
  const text = String(message || "");
  if (/no user found/i.test(text)) return "We couldn't find an account with that email address. Please check it and try again.";
  if (/wrong password|incorrect password/i.test(text)) return "That password is incorrect. Please try again.";
  if (!text || /unexpected response|validationfailed|something went wrong/i.test(text)) return "We couldn't sign you in. Please check your details and try again.";
  return text;
};

// Same typefaces as the public site (headings: Fraunces, text: Manrope).
const FONT_HREF = "https://fonts.googleapis.com/css2?family=Fraunces:wght@500;600&family=Manrope:wght@400;500;600;700&display=swap";

export const Login = (props) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.login);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState("");
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const submitLock = useRef(false);
  // Coordinator and Admin share this sign-in; the tab only changes the label.
  const [role, setRole] = useState(() => (new URLSearchParams(window.location.search).get("role") === "coordinator" ? "coordinator" : "admin"));

  usePageSeo({ title: "QSC System", noindex: true });

  const emailError = touched.email ? validateEmail(email) : "";
  const passwordError = touched.password ? validatePassword(password) : "";

  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_HREF;
    document.head.appendChild(link);
  }, []);

  // Land on the email field on desktop; skip it on touch devices so the keyboard does not pop up.
  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches) emailRef.current?.focus();
  }, []);

  useEffect(() => {
    if (user.data?.token) {
      navigate(getDefaultMenuPath(user.data?.menu ?? []), { replace: true });
      return;
    }

    if (user.error !== null) {
      setLoginError(friendlyLoginError(user.error));
      setPassword("");
      setTouched((current) => ({ ...current, password: false }));
      dispatch(clearLoginSession());
    }
  }, [user.data?.token, user.data?.menu, user.error, navigate, dispatch]);

  // After a failed attempt, once the fields are enabled again, put the cursor back in the password field.
  useEffect(() => {
    if (!isSubmitting && loginError) passwordRef.current?.focus();
  }, [isSubmitting, loginError]);

  const submitChange = async (post) => {
    setIsSubmitting(true);
    try {
      const response = await postData(post, "auth/login");
      if (response.status === 200) {
        dispatch(fetchLogin(post, response));
      } else {
        setLoginError(CONNECTION_ERROR);
        setPassword("");
      }
    } catch (error) {
      console.log(error);
      setLoginError(CONNECTION_ERROR);
      setPassword("");
    } finally {
      setIsSubmitting(false);
      submitLock.current = false;
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (submitLock.current) return; // a request is already running
    setTouched({ email: true, password: true });

    const emailProblem = validateEmail(email);
    const passwordProblem = validatePassword(password);
    if (emailProblem || passwordProblem) {
      (emailProblem ? emailRef : passwordRef).current?.focus();
      return;
    }

    submitLock.current = true;
    setLoginError("");
    submitChange({ email, password });
  };

  return (
    <LoginShell role={role} onRoleChange={setRole} headerProps={props}>
      {loginError && (
        <div className="qsc-login-alert" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{loginError}</span>
        </div>
      )}

      <form className="qsc-login-form" onSubmit={handleSubmit} noValidate>
        <div className="qsc-login-field">
          <label htmlFor="login-email">{role === "coordinator" ? "Coordinator ID" : "Admin username"}</label>
          <input
            ref={emailRef}
            id="login-email"
            name="email"
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            maxLength={EMAIL_MAX}
            value={email}
            disabled={isSubmitting}
            aria-invalid={emailError ? "true" : "false"}
            aria-describedby={emailError ? "login-email-error" : undefined}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
          />
          {emailError && (
            <p id="login-email-error" className="qsc-login-error">
              {emailError}
            </p>
          )}
        </div>

        <div className="qsc-login-field">
          <label htmlFor="login-password">Password</label>
          <div className="qsc-login-password">
            <input
              ref={passwordRef}
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              disabled={isSubmitting}
              aria-invalid={passwordError ? "true" : "false"}
              aria-describedby={passwordError ? "login-password-error" : undefined}
              onChange={(event) => setPassword(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            />
            <button type="button" className="qsc-login-show" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {passwordError && (
            <p id="login-password-error" className="qsc-login-error">
              {passwordError}
            </p>
          )}
        </div>

        <LoginOptions forgotMessage="Ask the QSC admin to reset your password." />

        <button type="submit" className="qsc-login-submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting && <span className="qsc-login-spinner" aria-hidden="true" />}
          {isSubmitting ? "Signing in…" : "Login"}
        </button>
      </form>
      <LoginRegister />
    </LoginShell>
  );
};

export default withLayout(Login);
