from app.tools import TOOL_REGISTRY, get_catalog, create_tool


def test_registry_has_four_tools():
    assert len(TOOL_REGISTRY) == 4
    types = [t["type"] for t in TOOL_REGISTRY]
    assert "SerperDevTool" in types
    assert "FileReadTool" in types
    assert "FileWriterTool" in types
    assert "ScrapeWebsiteTool" in types


def test_registry_entries_have_required_fields():
    for entry in TOOL_REGISTRY:
        assert "type" in entry
        assert "name" in entry
        assert "description" in entry
        assert "category" in entry
        assert "factory" in entry
        assert callable(entry["factory"])


def test_get_catalog_excludes_factory():
    catalog = get_catalog()
    for item in catalog:
        assert "factory" not in item
        assert "type" in item
        assert "name" in item


def test_create_tool_known_type():
    tool = create_tool("FileReadTool")
    assert tool is not None


def test_create_tool_unknown_type():
    tool = create_tool("NonExistentTool")
    assert tool is None


def test_create_tool_caching():
    cache = {}
    tool1 = create_tool("FileReadTool", cache=cache)
    tool2 = create_tool("FileReadTool", cache=cache)
    assert tool1 is tool2
