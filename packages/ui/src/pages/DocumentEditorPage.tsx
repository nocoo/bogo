import { useNavigate, useParams } from "react-router";
import { DocumentEditor, DocumentEditorSkeleton } from "@/components/document/DocumentEditor";
import { useWorkspaceContext } from "@/contexts/workspace-context";
import { useDocTypes } from "@/viewmodels/document/use-doc-types";
import { useDocument } from "@/viewmodels/document/use-document";
import { usePersonList } from "@/viewmodels/person/use-person-list";
import { useWorkspaceList } from "@/viewmodels/workspace/use-workspace-list";

export function DocumentEditorPage() {
	const { workspaceId } = useWorkspaceContext();
	const { isLoading: workspacesLoading } = useWorkspaceList();
	const { id } = useParams<{ id: string }>();
	const vm = useDocument(id ?? "");
	const personListVM = usePersonList();
	const docTypesVM = useDocTypes();
	const navigate = useNavigate();

	if (!workspaceId) {
		if (workspacesLoading) {
			return <DocumentEditorSkeleton onBack={() => navigate("/documents")} />;
		}
		return (
			<div className="flex items-center justify-center py-12 text-basalt-muted-foreground">
				Select a workspace to view documents
			</div>
		);
	}

	return (
		<DocumentEditor
			key={`${workspaceId}:${id}`}
			vm={vm}
			allPersons={personListVM.persons}
			allPersonsLoading={personListVM.isLoading}
			allPersonsError={personListVM.error}
			docTypes={docTypesVM.types}
			onBack={() => navigate("/documents")}
		/>
	);
}
