import { MyNfts } from "../../components/MyNfts";
import { WalletPanel } from "../../components/WalletPanel";

// Masaustunde: solda cuzdan notu, sagda My NFTs notu ve polaroid kartlar.
// Telefonda alt alta. (Her bilesen kendi kagit notunu kendisi cizer.)
export default function ProfilePage() {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 pt-2 lg:grid-cols-[20rem_1fr] lg:items-start">
      <WalletPanel />
      <MyNfts />
    </div>
  );
}
