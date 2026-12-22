import React, { useEffect, useRef, useState } from "react";
import { App } from "./App";
import { ServerApi } from "./serverApi/ServerApi";
import { IAuthResult } from "./serverApi/IAuthResult";
import { IUser } from "./serverApi/IUser";
import { registerGooglePrompt } from "./serverApi/authentication/registerGooglePrompt";
import { CircularProgress, styled, Typography } from "@mui/material";
import { knownQueryParams } from "./components/common/actions/searchParamHooks";
import { CredentialResponse } from "google-one-tap";
import { getLastUser, setLastUser } from "./serverApi/authentication/lastUser";

// Tests bring their own session, so there is nobody to remember for them.
function getRememberedUser(): IUser | undefined {
  const isTest =
    ServerApi.isTestMode() ||
    new URLSearchParams(window.location.search).has(knownQueryParams.testUser);

  return isTest ? undefined : getLastUser();
}

export const Bootstrapper: React.FC = () => {
  const isInitialized = useRef(false);

  // Starting out with the user of last time puts the app on screen at once,
  // with whatever it has cached for them, instead of the welcome page for as
  // long as restoring the session takes. Nothing is requested from the API
  // until that has completed (see ServerApi.signedIn).
  const [rememberedUser] = useState(getRememberedUser);
  const [user, setUser] = useState<IUser | undefined>(rememberedUser);
  const googleRef = useRef<HTMLDivElement | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isNotVisible, setIsNotVisible] = useState(true);

  useEffect(() => {
    if (isInitialized.current) {
      return;
    }

    isInitialized.current = true;

    // The app is on screen already. The refresh-token cookie restores the
    // session with a single request; Google's script loads alongside, so that
    // its silent prompt is ready should the cookie no longer do (expired,
    // revoked). Should that not lead anywhere either, tryToLoginAgain has the
    // header offer Google's button after a while.
    function signInInBackground() {
      const googleReady = registerGooglePrompt(onGoogleSignIn, null);

      // Only of interest should the cookie not do, and handled there.
      googleReady.catch(() => {});

      ServerApi.refreshSession()
        .then((authResult) => {
          if (authResult) {
            onAuthenticated(authResult);
            return;
          }

          return googleReady.then(() => ServerApi.tryToLoginAgain());
        })
        .catch((error) => {
          // Most likely offline, where the cached data is all there is anyway.
          console.warn("Could not sign in yet.", error);
          window.addEventListener("online", signInInBackground, { once: true });
        });
    }

    function onGoogleSignIn(response: CredentialResponse) {
      setIsLoading(true);

      ServerApi.authenticate(response.credential)
        .then(onAuthenticated)
        .finally(() => {
          setIsLoading(false);
        });
    }

    function onAuthenticated(authResult: IAuthResult) {
      setLastUser(authResult.user);

      // Somebody else than the one whose data is on screen: start over, so
      // that nothing of the previous user is left in memory.
      if (rememberedUser && rememberedUser.id !== authResult.user.id) {
        window.location.reload();
        return;
      }

      setUser(authResult.user);
    }

    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.has(knownQueryParams.testUser)) {
      ServerApi.setUpForTests(searchParams.get(knownQueryParams.testUser)!)
        .then((r) => {
          setUser(r.user);
        })
        .finally(() => setIsNotVisible(false));
      return;
    }

    // Tests sign in with the cookie as well, so a reload (e.g. when a test
    // navigates directly via page.goto) restores the session just like in
    // production - minus Google, which is not available in e2e tests.
    if (ServerApi.isTestMode()) {
      ServerApi.refreshSession()
        .then((authResult) => {
          if (authResult) {
            setUser(authResult.user);
          }
        })
        .finally(() => setIsNotVisible(false));
      return;
    }

    if (rememberedUser) {
      signInInBackground();
      return;
    }

    if (!googleRef.current) {
      return;
    }

    // Nobody to remember: One Tap signs the user in silently when possible and
    // otherwise renders the sign-in button.
    setIsNotVisible(false);
    registerGooglePrompt(onGoogleSignIn, googleRef.current).catch(
      console.error,
    );
  }, [rememberedUser]);

  if (user) {
    return <App user={user} />;
  }

  return (
    <Host isNotVisible={isNotVisible}>
      {isLoading ? (
        <CircularProgress sx={{ color: "common.white" }} />
      ) : (
        <WelcomeContainer>
          <IntroSection>
            <IntroSpacer />
            <Typography
              variant="h1"
              sx={{
                color: "common.black",
                fontSize: "90px",
                pb: 2,
                mb: 4,
              }}
            >
              engraved.
            </Typography>
            <Typography component={TaglineContainer} sx={{ fontWeight: 200 }}>
              <TaglineLine>Track what you want.</TaglineLine>
              <TaglineLine offset={20}>Remember what you must.</TaglineLine>
              <TaglineLine offset={40}>
                Everything engraved. in one place.
              </TaglineLine>
            </Typography>
          </IntroSection>
          <GoogleButtonSection>
            <GoogleButtonHost ref={googleRef} />
          </GoogleButtonSection>
        </WelcomeContainer>
      )}
    </Host>
  );
};

const Host = styled("div")<{ isNotVisible: boolean }>`
  display: flex;
  height: 100vh;
  width: 100%;
  justify-content: center;
  align-items: center;

  visibility: ${(p) => (p.isNotVisible ? "hidden" : "visible")};

  // https://www.eggradients.com/gradient/marley
  background-color: #118ab2;
  background-image: linear-gradient(
    319deg,
    #118ab2 0%,
    #06d6a0 37%,
    #ffd166 100%
  );
`;

const WelcomeContainer = styled("div")`
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
`;

const IntroSection = styled("div")`
  display: flex;
  flex-direction: column;
  height: 50%;
`;

const IntroSpacer = styled("div")`
  flex-grow: 1;
`;

const TaglineContainer = styled("div")`
  display: flex;
  flex-direction: column;
`;

const TaglineLine = styled("div")<{ offset?: number }>`
  padding-left: ${(p) => (p.offset ? `${p.offset}px` : "0")};
`;

const GoogleButtonSection = styled("div")`
  display: flex;
  align-items: center;
  height: 50%;
`;

const GoogleButtonHost = styled("div")`
  display: flex;
`;
