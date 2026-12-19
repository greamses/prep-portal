extends SceneTree
const Updates=preload("res://updates.gd")
const Story=preload("res://logic/story.gd")
const OUT="res://build/pack-test/"
const SLOT="res://build/update-test/"

func _initialize():
	call_deferred("test")

func test():
	# A small pack for the recovery checks. The real update is the full
	# --export-pack made after the APK, published by last-light-preview.yml.
	DirAccess.make_dir_recursive_absolute(OUT)
	DirAccess.make_dir_recursive_absolute(SLOT)
	var version=int(OS.get_environment("CONTENT_VERSION"))
	assert(version>=Updates.BUNDLED)
	var file=Updates.filename(version)
	var pack=PCKPacker.new()
	assert(pack.pck_start(OUT+file)==OK)
	assert(pack.add_file(Story.DATA,Story.DATA)==OK)
	assert(pack.flush()==OK)
	var manifest={"version":version,"min_app":Updates.BUILD,"url":Updates.BASE+file,
		"size":FileAccess.open(OUT+file,FileAccess.READ).get_length(),"sha256":FileAccess.get_sha256(OUT+file)}
	assert(Story.save(manifest,OUT+"manifest.json"))
	var client=Updates.new()
	root.add_child(client)
	client.folder=SLOT
	var candidate=manifest.duplicate()
	candidate.version=Updates.BUNDLED+1
	candidate.url=Updates.BASE+Updates.filename(candidate.version)
	var tmp=SLOT+"incoming.part"
	assert(DirAccess.copy_absolute(OUT+file,tmp)==OK)
	for field in ["size","min_app","sha256","url"]:
		var bad=candidate.duplicate()
		bad[field]={"size":1,"min_app":999,"sha256":"0".repeat(64),"url":"https://example.org/pack"}[field]
		assert(not client.stage(bad))
	assert(client.stage(candidate))
	assert(client.mount())
	assert(not client.compatible(candidate))
	assert(Story.read(Story.DATA).chapters[0].title=="The Awakening")
	var reboot=Updates.new()
	root.add_child(reboot)
	reboot.folder=SLOT
	candidate.version+=1
	candidate.url=Updates.BASE+Updates.filename(candidate.version)
	assert(Story.save(candidate,SLOT+"pending.json"))
	assert(not reboot.mount() and reboot.installed==Updates.BUNDLED+1)
	print("Pack integrity, mount and fallback passed")
	quit(0)
