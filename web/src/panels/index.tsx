import type { Panel } from "../state/store";
import { BookmarksPanel, DirectoryPanel, DownloadsPanel, HelpPanel, HistoryPanel } from "./Panels";

export default function Panels({ panel, onClose }: { panel: Panel; onClose: () => void }) {
	return (
		<>
			<HistoryPanel open={panel === "history"} onClose={onClose} />
			<BookmarksPanel open={panel === "bookmarks"} onClose={onClose} />
			<DirectoryPanel open={panel === "directory"} onClose={onClose} />
			<DownloadsPanel open={panel === "downloads"} onClose={onClose} />
			<HelpPanel open={panel === "help"} onClose={onClose} />
		</>
	);
}
