import { MyNfts } from "../../components/MyNfts";
import { WalletPanel } from "../../components/WalletPanel";
import { Paper } from "../../components/shell/Paper";

export default function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10 pt-2">
      <Paper pin="green">
        <WalletPanel />
      </Paper>
      <Paper pin="yellow">
        <MyNfts />
      </Paper>
    </div>
  );
}