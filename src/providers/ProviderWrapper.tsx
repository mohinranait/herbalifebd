'use client';
import { useAppDispatch } from "@/hooks/hooks";
import { setUser, userLogout } from "@/redux/features/authSlice";
import { useAuthUserQuery } from "@/redux/service/auth";
import React, { useEffect } from "react";

const ProviderWrapper = ({ children }: { children: React.ReactNode }) => {
  const { data, error } = useAuthUserQuery();
  const user = data?.payload;
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (user) {
      dispatch(setUser({ user }));
    }
  }, [user, dispatch]);

  // The browser still remembers a user whose login has ended (expired, or the account is banned)
  const loggedOut = Boolean(error && "status" in error && error.status === 401);
  useEffect(() => {
    if (loggedOut) dispatch(userLogout());
  }, [loggedOut, dispatch]);

  return (
    <>
     
      {children}
    </>
  );
};

export default ProviderWrapper;
