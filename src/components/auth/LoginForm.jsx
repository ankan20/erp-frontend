"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getCookie, setCookie } from "@/lib/cookies";
import { ROLE, ROLE_HOME } from "@/config/role.config";
import { getLocalStorage, setLocalStorage } from "@/lib/localStorage";
import { setPerson } from "@/lib/eventDay";
import LoginSnowman from "@/components/season/LoginSnowman";

const LoginForm = () => {
  const [formData, setFormData] = useState({
    loginId: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const formRef = useRef(null);
  const [field, setField] = useState(null); // field with the cursor, for the snowman
  const router = useRouter();

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));

    if (errorMessage) setErrorMessage("");
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  const isTokenPresent = getLocalStorage("token");
  if(isTokenPresent)return;



  if (!formData.loginId || !formData.password) {
    setErrorMessage("Login ID and Password are required.");
    toast.error("Please fill all fields");
    return;
  }

  try {
    setLoading(true);
    setErrorMessage("");

    
    let res = await apiRequest({
      url: API_ENDPOINTS.LOGIN,
      method: "POST",
      data: {
        loginUserName: formData.loginId,
        password: formData.password,
      },
      requireAuth: false, 
    });
    
    const user = res?.data?.[0];

    if (!user || !user.token) {
      throw new Error("Invalid response from server");
    }

    setLocalStorage("token", user.token)
    sessionStorage.removeItem("noticesLater"); // a new login shows unread circulars again
    setCookie("userId", user.id);
    setLocalStorage("userName", user.username);
    setPerson(user); // birthday and gender, for the event days
    setCookie("role", user.role);
    if(user.role ===ROLE.SUPER_ADMIN){
      let resp = await apiRequest({
      url: API_ENDPOINTS.GET_COMPANIES,
      method: "GET",
    });
      setCookie("companyId",resp?.data?.[0]?.companyId);
    }
    toast.success("Login successful");

    const token = getLocalStorage("token");
    const role = getCookie("role");

    if (token) {
    if (user.consent_required === true) {
      setLocalStorage("consent_accepted", "false");
      router.replace("/consent");
    } else {
      setLocalStorage("consent_accepted", "true");
      router.replace(ROLE_HOME[role] || "/");
    }
  }

  } catch (error) {
    setErrorMessage(error.message || "Login failed");
    toast.error(error.message || "Login failed");
  } finally {
    setLoading(false);
  }
};

useEffect(()=>{
    const token = getLocalStorage("token");
    const role = getCookie("role");

    if (token) {
    // User already has a session — mark consent as accepted so the guard doesn't block them
    if (getLocalStorage("consent_accepted") !== "false") {
      setLocalStorage("consent_accepted", "true");
    }
    router.replace(ROLE_HOME[role] || "/");
  }
},[])

  return (
    <div className="min-h-screen bg-[#ececec] flex items-center justify-center px-4 py-6">
      <div className="w-full max-w-350 grid lg:grid-cols-[1fr_1.35fr] gap-8 items-center">
        {/* LEFT SIDE */}
        <div className="space-y-20">
          <div className="space-y-2">
            <div className="space-y-7">
              <p className="text-[#0c3472] text-[28px] font-medium ">Welcome to</p>

            <div className="leading-none">
              <h1>
                <Image
                  src="/assets/brand/edox-logo.png"
                  alt="Edox – Record | Manage | Reconcile"
                  width={1377}
                  height={419}
                  priority
                  className="w-[260px] sm:w-[340px] h-auto"
                />
              </h1>
              <p className="text-[22px] text-black pt-2">
              Company Name:{" "}
              <span className="font-semibold">
                Dishaan Hi-tech (India) Pvt. Ltd.
              </span>
            </p>
            </div>

            </div>
            

            
          </div>

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            onFocus={(e) => setField(e.target.name || null)}
            onBlur={() => setField(null)}
            className="max-w-130 "
          >
            <div className="space-y-3">
              <div className="grid grid-cols-[170px_1fr] items-center gap-4">
                <Label className="text-[22px] font-normal">Log in ID</Label>
                <Input
                  name="loginId"
                  value={formData.loginId}
                  onChange={handleChange}
                  disabled={loading}
                  placeholder="Login ID or Mobile Number"
                  className="h-10 bg-white border-gray-400 text-[20px] font-medium placeholder:text-gray-400 placeholder:text-[15px]"
                />
              </div>

              <div className="grid grid-cols-[170px_1fr] items-center gap-4">
                <Label className="text-[22px] font-normal">Password</Label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    disabled={loading}
                    placeholder="Enter Password"
                    className="h-10 bg-white border-gray-400 text-[20px] font-medium pr-10 placeholder:text-gray-400 placeholder:text-[15px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </div>

            {errorMessage && (
              <p className="text-red-500 text-sm mt-3">{errorMessage}</p>
            )}

            <div className="flex items-center justify-between pt-8">
              <Link
                href="/forgot-password"
                className="text-[16px] text-[#6d98c9] hover:underline"
              >
                Forgot Password?
              </Link>
              <Button
                type="submit"
                disabled={loading}
                className="w-40 h-12 text-[26px] bg-[#6d98c9] hover:bg-[#5b88bc] rounded-md cursor-pointer"
              >
                {loading ? "..." : "Log in"}
              </Button>
            </div>
          </form>
        </div>

        {/* RIGHT SIDE */}
        <div className="relative">
          <LoginSnowman
            formRef={formRef}
            field={field}
            passwordLength={formData.password.length}
            showPassword={showPassword}
            failed={!!errorMessage}
          />
          <div className="relative rounded-[50px] overflow-hidden">
            <Image
              src="/assets/login.png"
              alt="Construction ERP"
              width={1000}
              height={700}
              priority
              className="w-full h-auto object-cover"
            />

            {/* SMALL LOGO */}
            <div className="absolute top-6 right-6 z-20  px-3 py-2 rounded-md ">
              <Image
                src="/assets/company_logo.png"
                alt="Company Logo"
                width={220}
                height={80}
                priority
                className="w-auto h-auto"
              />
            </div>
          </div>

          <p className="text-center mt-6 text-[18px] font-medium">
            Developed by : Ankan Das & Soumajit Maity.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
