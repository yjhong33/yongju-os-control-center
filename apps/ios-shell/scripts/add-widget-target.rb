# Adds the "TodayWidget" WidgetKit extension to ios/App/App.xcodeproj (idempotent), shares Shared/ with the app,
# turns on the App Group for both, and embeds the extension in the app. Run once after `npx cap add ios`:
#   gem install xcodeproj && ruby scripts/add-widget-target.rb
require 'xcodeproj'

APP_ID = ENV.fetch('APP_ID', 'dev.yongju.thirtydays')
root = File.expand_path('../ios/App', __dir__)
project = Xcodeproj::Project.open(File.join(root, 'App.xcodeproj'))
app = project.targets.find { |t| t.name == 'App' } or abort 'App target not found'

def group_for(project, name, path)
  project.main_group.children.find { |g| g.respond_to?(:path) && g.path == path } ||
    project.main_group.new_group(name, path)
end

def add_file(group, name)
  group.files.find { |f| f.path == name } || group.new_reference(name)
end

shared = group_for(project, 'Shared', 'Shared')
snapshot_ref = add_file(shared, 'TodaySnapshot.swift')

app_group = project.main_group.children.find { |g| g.respond_to?(:path) && g.path == 'App' }
%w[AppBridgeViewController.swift WidgetBridgePlugin.swift NativeAuthPlugin.swift].each do |name|
  ref = add_file(app_group, name)
  app.source_build_phase.add_file_reference(ref, true)
end
add_file(app_group, 'App.entitlements')
app.source_build_phase.add_file_reference(snapshot_ref, true)

widget = project.targets.find { |t| t.name == 'TodayWidget' }
unless widget
  widget = project.new_target(:app_extension, 'TodayWidget', :ios, '17.0', nil, :swift)
  group = group_for(project, 'TodayWidget', 'TodayWidget')
  %w[TodayWidget.swift TodayCardView.swift ToggleHabitIntent.swift IconNames.swift].each do |name|
    widget.source_build_phase.add_file_reference(add_file(group, name), true)
  end
  widget.source_build_phase.add_file_reference(snapshot_ref, true)
  assets = group.files.find { |f| f.path == 'Icons.xcassets' } || group.new_reference('Icons.xcassets')
  widget.resources_build_phase.add_file_reference(assets, true)
  add_file(group, 'Info.plist')
  add_file(group, 'TodayWidget.entitlements')
  %w[WidgetKit SwiftUI AppIntents].each { |fw| widget.add_system_framework(fw) }

  embed = app.copy_files_build_phases.find { |p| p.name == 'Embed Foundation Extensions' } ||
          app.new_copy_files_build_phase('Embed Foundation Extensions')
  embed.dst_subfolder_spec = Xcodeproj::Constants::COPY_FILES_BUILD_PHASE_DESTINATIONS[:plug_ins]
  build_file = embed.add_file_reference(widget.product_reference, true)
  build_file.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
  app.add_dependency(widget)
end

widget.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = "#{APP_ID}.widget"
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['INFOPLIST_FILE'] = 'TodayWidget/Info.plist'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['CODE_SIGN_ENTITLEMENTS'] = 'TodayWidget/TodayWidget.entitlements'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '17.0'
  s['SWIFT_VERSION'] = '5.0'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['MARKETING_VERSION'] = '1.0'
  s['CURRENT_PROJECT_VERSION'] = '1'
  s['SKIP_INSTALL'] = 'YES'
  s['ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME'] = ''
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
  s['CODE_SIGN_STYLE'] = 'Automatic'
end
app.build_configurations.each do |c|
  c.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
  c.build_settings['PRODUCT_BUNDLE_IDENTIFIER'] = APP_ID
  c.build_settings['MARKETING_VERSION'] ||= '1.0'
end

project.save
puts "TodayWidget target ready (#{APP_ID}.widget)"
