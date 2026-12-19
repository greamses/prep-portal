extends Node
# Only mount at startup, from boot.gd, before any game script loads. A pack
# is a full export of the game, so it replaces scripts, scenes, puzzles,
# models and textures. Only boot.gd and this file stay as shipped.
signal app_needed
signal staged
const Story=preload("res://logic/story.gd")
# Packs live on a rolling GitHub release so publishing never needs a site deploy.
const BASE="https://github.com/greamses/prep-portal/releases/download/last-light-updates/"
const APP_URL="https://www.prepportal.com.ng/downloads/last-light.apk"
# Bump BUILD when boot.gd, updates.gd, permissions, plugins or the engine
# change: packs built for a newer shell then ask players for the new app.
const BUILD=3
# CI writes the build's run number here, so a fresh install never
# downloads the pack it already contains.
const BUNDLED=1
const MAX_BYTES=128*1024*1024
var folder="user://"
var installed=BUNDLED
var needs_app=false

static func filename(version):
	return "content-%d.pck"%version

func compatible(info):
	if not info is Dictionary: return false
	for key in ["version","min_app","size"]:
		if not info.get(key) is int or info[key]<1: return false
	if info.min_app>BUILD or info.version<=installed or info.size>MAX_BYTES: return false
	var digest=info.get("sha256")
	return digest is String and digest.length()==64 and digest.is_valid_hex_number() and info.get("url")==BASE+filename(info.version)

func verified(info,path):
	if not compatible(info) or not FileAccess.file_exists(path): return false
	var f=FileAccess.open(path,FileAccess.READ)
	if not f or f.get_length()!=info.size: return false
	f.close()
	return FileAccess.get_sha256(path)==info.sha256

func stage(info):
	var path=folder+"incoming.part"
	if not verified(info,path): return false
	if DirAccess.rename_absolute(path,folder+filename(info.version))!=OK: return false
	return Story.save(info,folder+"pending.json")

func mount():
	var previous=Story.read(folder+"installed.json")
	var pending=Story.read(folder+"pending.json")
	if compatible(previous) and compatible(pending) and pending.version<=previous.version:
		pending=null
	for info in [pending,previous]:
		if not compatible(info): continue
		var path=folder+filename(info.version)
		if not verified(info,path) or not ProjectSettings.load_resource_pack(path): continue
		if info==pending and Story.save(info,folder+"installed.json"):
			DirAccess.remove_absolute(folder+"pending.json")
			if compatible(previous): DirAccess.remove_absolute(folder+filename(previous.version))
		installed=info.version
		return info==pending
	return false

func download(url,limit,path=""):
	var req=HTTPRequest.new()
	add_child(req)
	req.timeout=45 if path else 6
	req.use_threads=true
	# GitHub release downloads redirect to its file host. The pack is still
	# checked against the manifest's size and SHA-256 before it is used.
	req.max_redirects=4
	req.accept_gzip=false
	req.body_size_limit=limit
	req.download_file=path
	if req.request(url)!=OK:
		req.queue_free()
		return null
	var reply=await req.request_completed
	req.queue_free()
	if reply[0]!=HTTPRequest.RESULT_SUCCESS or reply[1]!=200: return null
	return reply[3]

func check():
	var partial=folder+"incoming.part"
	if FileAccess.file_exists(partial): DirAccess.remove_absolute(partial)
	var body=await download(BASE+"manifest.json",4096)
	if body==null: return
	var parsed=JSON.new()
	if parsed.parse(body.get_string_from_utf8())!=OK: return
	var info=Story.integers(parsed.data)
	if info is Dictionary and info.get("min_app") is int and info.min_app>BUILD:
		needs_app=true
		app_needed.emit()
		return
	if not compatible(info): return
	if await download(info.url,info.size,partial)!=null and stage(info):
		staged.emit()
		return
	if FileAccess.file_exists(partial): DirAccess.remove_absolute(partial)
