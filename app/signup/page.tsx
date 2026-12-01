
import PageHead from "@/components/PageHead";
import SignupForm from "@/components/SignupForm";


export const metadata = {
  title: "Create Account | NagarNazar",
};

export default function SignupPage() {
  return (
    <div className="wrap page narrow">
      <PageHead
        title="Create Account"
        sub="Register using your college email address."
      />
      <SignupForm />
    </div>
  );
}
