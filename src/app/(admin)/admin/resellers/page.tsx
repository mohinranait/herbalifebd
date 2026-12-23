import { Navbar } from "@/components/shared/NavBar";
import { Main } from "@/components/ui/main";
import ResellerList from "./components/ResellerList";

const ResellersPage = () => {
  return (
    <>
      <Navbar fixed />
      <Main>
        <ResellerList />
      </Main>
    </>
  );
};

export default ResellersPage;
