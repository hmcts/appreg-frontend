Feature: Application List Bulk Upload

    @regression @applicationsList @applicationListEntry @core @ARCPOC-632 @ARCPOC-821 @ARCPOC-1500 @ARCPOC-1506 @ARCPOC-1748 @ARCPOC-1822 @ARCPOC-1832 @ARCPOC-1848 @ARCPOC-1971
    Scenario Outline: Application List - Bulk Upload Entries Via CSV File With Application Codes Fee Required = 'N'
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | status   | description   | courtLocationCode   |
            | <APIDate> | <Time> | <Status> | <Description> | <courtLocationCode> |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status   | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       | <Status> |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        Then User See "Select the bulk applications file you wish to upload." On The Page
        # Use active base CSDS applicants BGAS and Total, not environment-specific test applicants.
        When User Uploads The File "bulk-upload-entries-fee-not-required.csv"
        When User Clicks On The "Upload file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Success Banner "Success Bulk upload complete" Does Not Contain Link "Click here to update fee details on newly uploaded applications"
        Then User Sees Success Banner "Success Bulk upload complete" Containing "2 applications imported successfully."
        Then User Sees Success Banner "Success Bulk upload complete" Containing "Total fees for uploaded applications: £0.00"
        # Export must not be offered when there are no validation errors
        Then User Should Not See The Button "Export the file with errors shown"
        Then User See "Applications list" On The Page
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number     | Applicant                   | Respondent                           | Postcode | Title                        | Fee | Resulted |
            | 1               | AC-{SCENARIO_ID}-1 | British Gas Trading Limited | Greenfield Finance {SCENARIO_ID} Ltd | WS1 1SY  | Warrant of Control (Company) | No  |          |
            | 2               | AC-{SCENARIO_ID}-2 | Total Gas and Power         | James Hargreaves{SCENARIO_ID}        | B1 1BB   | Warrant of Control           | No  |          |
        Then User Should Not See The Link "Click here to update fee details on newly uploaded applications"
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
        Examples:
            | User  | APIDate  | Time           | Status | Description          | courtLocationCode | SearchDate | DisplayDate  | Entries | Court                         |
            | user1 | todayiso | timenowhhmm-2h | OPEN   | BulkUp_{SCENARIO_ID} | RCJ001            | today      | todaydisplay | 0       | Royal Courts of Justice Set 1 |

    @regression @applicationsList @applicationListEntry @ARCPOC-632 @ARCPOC-821 @ARCPOC-1500 @ARCPOC-1493 @ARCPOC-1506 @ARCPOC-1848 @ARCPOC-1971
    Scenario Outline: Application List - Bulk Upload Entries Via CSV File With Application Codes Fee Required = 'Y'
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | status   | description   | courtLocationCode   |
            | <APIDate> | <Time> | <Status> | <Description> | <courtLocationCode> |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status   | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       | <Status> |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        Then User See "Select the bulk applications file you wish to upload." On The Page
        When User Uploads The File "bulk-upload-entries-fee-required.csv"
        When User Clicks On The "Upload file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Success Banner "Success Bulk upload complete" Containing Link "Click here to update fee details on newly uploaded applications"
        Then User Sees Success Banner "Success Bulk upload complete" Containing "2 applications imported successfully."
        Then User Sees Success Banner "Success Bulk upload complete" Containing "Total fees for uploaded applications: £27.00"
        # Export must not be offered when there are no validation errors
        Then User Should Not See The Button "Export the file with errors shown"
        Then User See "Applications list" On The Page
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number     | Applicant                   | Respondent                           | Postcode | Title                                                                                                     | Fee | Resulted |
            | 1               | AC-{SCENARIO_ID}-1 | British Gas Trading Limited | Globex Corporation {SCENARIO_ID} Ltd | WS1 1SY  | Rights of Entry Warrant - Gas Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 | Yes |          |
            | 2               | AC-{SCENARIO_ID}-2 | Total Gas and Power         | John Hargreaves{SCENARIO_ID}         | B1 1BB   | Warrant of Control                                                                                        | No  |          |
        Then User Clicks On The Link "Click here to update fee details on newly uploaded applications"
        # Add Fee Details for Bulk Uploaded Application(s) where Fee Required = 'Y'
        Then User Sees Page Heading "Update fee details"
        And User Should See Row In Table "Updating fees for the following application(s)" With Values:
            | Applicant                   | Respondent                           | Application title                                                                                         | Fee required | Resulted |
            | British Gas Trading Limited | Globex Corporation {SCENARIO_ID} Ltd | Rights of Entry Warrant - Gas Operator - Rights of Entry (Gas and Electricity Boards) Act 1954, section 2 | Yes          |          |
        Then User Should See The Button "Update fee details" Is Disabled
        When User Checks The Checkbox With Label "Off site fee applies"
        Then User Should See The Button "Update fee details" Is Enabled
        Then User See "Selecting this will apply the off site fee to the entry." On The Page
        And User See "No fees exist" On The Page
        And User See "Update fee status" On The Page
        Then User Selects "Paid" In The "Fee status" Dropdown
        When User Set Date Field "Status date" To "<SearchDate>"
        Then User Enters "BUldFee{RANDOM}" Into The "Payment reference" Textbox
        When User Clicks On The "Add fee details" Button
        When User Clicks On The "Update fee details" Button
        Then User See "Are you sure you want to add these fees to the following applications?" On The Page
        When User Clicks On The "Continue" Button
        Then User Sees Success Banner "Fees updated" Containing "Fees have been successfully updated"
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Entries" With:
            | Sequence number | Account number     | Applicant                   | Respondent                           | Postcode | Fee |
            | 1               | AC-{SCENARIO_ID}-1 | British Gas Trading Limited | Globex Corporation {SCENARIO_ID} Ltd | WS1 1SY  | Yes |
        Then User Sees Page Heading "Applications list entry update"
        When User Clicks On The "Show all sections" Button
        Then User Should See Row In Table "Current fee statuses table" In The Accordion "Civil fee" With Values:
            | Fee Status | Status Date  | Payment Ref     |
            | DUE        | todaydisplay |                 |
            | PAID       | todaydisplay | BUldFee{RANDOM} |
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
        Examples:
            | User  | APIDate  | Time           | Status | Description          | courtLocationCode | SearchDate | DisplayDate  | Entries | Court                         |
            | user1 | todayiso | timenowhhmm-2h | OPEN   | BulkUp_{SCENARIO_ID} | RCJ001            | today      | todaydisplay | 0       | Royal Courts of Justice Set 1 |

    @regression @applicationsList @applicationListEntry @ARCPOC-632 @ARCPOC-1502 @ARCPOC-1971 @ARCPOC-582
    Scenario Outline: Application List - Bulk Upload Fails With Invalid CSV Headers
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | status   | description   | courtLocationCode   |
            | <APIDate> | <Time> | <Status> | <Description> | <courtLocationCode> |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status   | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       | <Status> |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        # File other than Pipe Seperated CSV is uploaded and validation error is displayed
        When User Uploads The File "sample.txt"
        Then User Sees Validation Error Banner "There is a problem" Containing "Please upload a valid CSV file."
        # File with No headers is uploaded and validation error is displayed
        When User Uploads The File "bulk-upload-entries_FileWithNoHeaders.csv"
        When User Clicks On The "Upload file" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Uploaded file must be a valid CSV file"
        # File with wrong headers is uploaded and validation error is displayed
        When User Uploads The File "bulk-upload-wrong-headers.csv"
        When User Clicks On The "Upload file" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Uploaded file must be a valid CSV file"
        # File with Invalid Delimiter is uploaded and validation error is displayed
        When User Uploads The File "bulk-upload-entries_Invalid_delimiter.csv"
        When User Clicks On The "Upload file" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Uploaded file must be a valid CSV file"
        Then User Should Not See The Table "Errors found in this upload"
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
        Examples:
            | User  | APIDate  | Time           | Status | Description            | courtLocationCode | SearchDate | DisplayDate  | Entries | Court                         |
            | user1 | todayiso | timenowhhmm-2h | OPEN   | BulkFail_{SCENARIO_ID} | RCJ001            | today      | todaydisplay | 0       | Royal Courts of Justice Set 1 |

    @regression @applicationsList @applicationListEntry @ARCPOC-1502 @ARCPOC-1563 @ARCPOC-1506 @ARCPOC-1971 @ARCPOC-582 @ARCPOC-2030 @ARCPOC-1998
    Scenario Outline: Application List - Correct Multiple CSV Records and Import the Complete File
        # Application List Setup
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | status   | description   | courtLocationCode   |
            | <APIDate> | <Time> | <Status> | <Description> | <courtLocationCode> |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Navigate To Bulk Upload
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description   | CourtSearch | Court | Status   | Other location | CJA | CJASearch |
            | <SearchDate> |      | <Description> |             |       | <Status> |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        # Check validation and persistence after the original upload
        When User Uploads The File "bulk-upload-invalid-values-one-header-per-row.csv"
        When User Clicks On The "Upload file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Validation Error Banner "Bulk upload failed" Containing "See the table below for more details"
        Then User See "No applications were uploaded" On The Page
        Then User See "Edit the remaining 2 records with errors before uploading." On The Page
        Then User Should See The Button "Upload corrected file" Is Disabled
        Then User Should See The Button "Download edited CSV" Is Disabled
        When User Makes GET API Request To "/application-lists/:listId/entries?pageNumber=0&pageSize=10&sort=sequenceNumber,asc"
        Then User Verify Response Status Code Should Be "200"
        Then User Verify Response Body Property "totalElements" Should Be "0"
        # Correct two fields in the first record and leave a different invalid email in the second
        When User Clicks "Edit record" Button In Row Of Table "Errors found in this upload" With:
            | CSV row | Applicant code | Errors                                                                                                                                                                  | Status           |
            | 2       | APP012         | Respondent telephone: Provide a valid UK telephone number.Respondent postcode: Provide a valid UK postcode.Applicant code: The standard applicant does not exist APP012 | Needs correction |

        Then User See "Correct errors in CSV row 2" On The Page
        Then User Sees Error Summary Message "Errors from the last upload Applicant code: The standard applicant does not exist APP012 Respondent postcode: Provide a valid UK postcode. Respondent telephone: Provide a valid UK telephone number."
        Then User See "Saving changes does not upload any applications. Return to the error list and upload the corrected file to validate all records again." On The Page
        # Verify Invalid values for fields where Errors exist
        Then User Verifies The "Applicant code" Textbox Has Value "APP012"
        Then User Sees Field Error "The standard applicant does not exist APP012" For "Applicant code"
        Then User Verifies The "Respondent postcode" Textarea Has Value "INVALID99"
        Then User Sees Field Error "Provide a valid UK postcode." For "Respondent postcode"
        Then User Verifies The "Respondent telephone" Textarea Has Value "invalid"
        Then User Sees Field Error "Provide a valid UK telephone number." For "Respondent telephone"
        # Then User Verifies The "Application code" Textarea Has Value "IVAPPCODE"
        # Then User Sees Field Error "The application code does not eixst IVAPPCODE" For "Application code"
        # Correct the fields - applicant code, respondent postocde, respondent telephone, application code
        Then User Selects "BGAS" From The Textbox "Applicant code" Autocomplete By Typing "BG"
        Then User Enters "WS1 1SY" Into The "Respondent postcode" Textarea
        Then User Enters "0207 1234567" Into The "Respondent telephone" Textarea
        # Then User Selects "EF99007" From The Textbox "Application code" Autocomplete By Typing "EF"
        # Save the first record and edit the second record with a different invalid email
        When User Clicks On The "Save changes" Button
        Then User Should See The Button "Upload corrected file" Is Disabled
        When User Clicks "Edit record" Button In Row Of Table "Errors found in this upload" With:
            | CSV row |
            | 4       |
        Then User See "Correct errors in CSV row 4" On The Page
        Then User Verifies The "Respondent email" Textarea Has Value "invalid.example.com"
        Then User Sees Field Error "Field has been rejected" For "Respondent email"
        Then User Enters "still.invalid" Into The "Respondent email" Textarea
        When User Clicks On The "Save changes" Button
        Then User Should See The Button "Upload corrected file" Is Enabled
        When User Makes GET API Request To "/application-lists/:listId/entries?pageNumber=0&pageSize=10&sort=sequenceNumber,asc"
        Then User Verify Response Status Code Should Be "200"
        Then User Verify Response Body Property "totalElements" Should Be "0"

        # The backend rejects the edited email and creates no applications
        When User Clicks On The "Upload corrected file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Validation Error Banner "Bulk upload failed" Containing "See the table below for more details"
        Then User See "Edit the remaining 1 record with errors before uploading." On The Page
        Then User Should See Row 1 In Table "Errors found in this upload" With Values:
            | CSV row | Status           |
            | 4       | Needs correction |
        When User Makes GET API Request To "/application-lists/:listId/entries?pageNumber=0&pageSize=10&sort=sequenceNumber,asc"
        Then User Verify Response Status Code Should Be "200"
        Then User Verify Response Body Property "totalElements" Should Be "0"

        # Finish the correction and confirm that every record is imported exactly once
        When User Clicks "Edit record" Button In Row Of Table "Errors found in this upload" With:
            | CSV row |
            | 4       |
        Then User Verifies The "Respondent email" Textarea Has Value "still.invalid"
        Then User Sees Field Error "Field has been rejected" For "Respondent email"
        Then User Enters "row-four@example.com" Into The "Respondent email" Textarea
        When User Clicks On The "Save changes" Button
        Then User Should See The Button "Upload corrected file" Is Enabled
        When User Clicks On The "Upload corrected file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Success Banner "Success Bulk upload complete" Containing "3 applications imported successfully."
        When User Makes GET API Request To "/application-lists/:listId/entries?pageNumber=0&pageSize=10&sort=sequenceNumber,asc"
        Then User Verify Response Status Code Should Be "200"
        Then User Verify Response Body Should Have:
            | totalElements                                                  | 3                             |
            | content[0].accountNumber                                       | ARC-582-ROW-2                 |
            | content[0].respondent.organisation.name                        | Correction Test Company Ltd   |
            | content[0].respondent.organisation.contactDetails.addressLine1 | 2 Test Street                 |
            | content[0].respondent.organisation.contactDetails.postcode     | WS1 1SY                       |
            | content[0].respondent.organisation.contactDetails.phone        | 0207 1234567                  |
            | content[1].accountNumber                                       | ARC-582-ROW-3                 |
            | content[1].respondent.person.name.firstName                    | Jamie                         |
            | content[1].respondent.person.name.lastName                     | Reed                          |
            | content[1].respondent.person.contactDetails.addressLine1       | 3 Test Road                   |
            | content[1].respondent.person.contactDetails.postcode           | B1 1BB                        |
            | content[1].respondent.person.contactDetails.email              | row-three@example.com         |
            | content[2].accountNumber                                       | ARC-582-ROW-4                 |
            | content[2].respondent.organisation.name                        | Correction Review Company Ltd |
            | content[2].respondent.organisation.contactDetails.addressLine1 | 4 Test Street                 |
            | content[2].respondent.organisation.contactDetails.email        | row-four@example.com          |
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
        Examples:
            | User  | APIDate  | Time           | Status | Description                 | courtLocationCode | SearchDate | DisplayDate  | Entries | Court                         |
            | user1 | todayiso | timenowhhmm-2h | OPEN   | BulkFailTable_{SCENARIO_ID} | RCJ001            | today      | todaydisplay | 0       | Royal Courts of Justice Set 1 |

    @regression @applicationsList @applicationListEntry @ARCPOC-1502 @ARCPOC-1971 @ARCPOC-582
    Scenario: Application List - Bulk Upload Fails - Verify CSV Import Error In Editor Table For On-screen Correction - Pagination Enabled and Sorting Functionality
        # Application List Setup
        Given User Authenticates Via API As "user1"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time           | status | description                        | courtLocationCode |
            | todayiso | timenowhhmm-2h | OPEN   | BulkFailSortingTable_{SCENARIO_ID} | RCJ001            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Navigate To Bulk Upload
        When User Signs In With Microsoft SSO As "user1"
        When User Searches Application List With:
            | Date  | Time | Description                        | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | today |      | BulkFailSortingTable_{SCENARIO_ID} |             |       | OPEN   |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date         | Time           | Location                      | Description                        | Entries | Status |
            | todaydisplay | timenowhhmm-2h | Royal Courts of Justice Set 1 | BulkFailSortingTable_{SCENARIO_ID} | 0       | OPEN   |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        # Upload Invalid CSV And Wait For Validation Failure
        Given User Has No Downloaded CSVs
        When User Uploads The File "bulk-upload-modernised-invalid-data-row-values.csv"
        When User Clicks On The "Upload file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Validation Error Banner "Bulk upload failed" Containing "The bulk upload could not be completed. See the table below for more details. Please re-try the upload once these errors have been resolved"
        # Verify Texts BEFORE Table
        Then User See "Then User See "No applications were uploaded" On The Page
        Then User See "Errors were found in 2 records. Edit the records below, then upload the complete corrected file. Further errors may be found when the file is validated again." On The Page
        Then User See "Changes are kept only while you remain on this page. Download the corrected CSV to keep a copy." On The Page
        # Verify Table
        Then User Should See Table "Errors found in this upload" Has Sortable Headers "CSV row, Applicant code, Status"
        Then User Should See Table "Errors found in this upload" Header "Errors" Is Not Sortable
        #Search for a specific row details in the error table and verify the values (Pagination is enabled)
        Then User Should See Row In Table "Errors found in this upload" With Values:
            | CSV row | Applicant code | Errors                                                    | Status           |
            | 23      | BGAS           | Field has been rejectedNo valid code can be found CT99005 | Needs correction |
        # Verify default sort order
        Then User Should See Table "Errors found in this upload" Header "CSV row" Has Sort Order "ascending"
        Then User Should See Table "Errors found in this upload" Header "Applicant code" Has Sort Order "none"
        Then User Should See Table "Errors found in this upload" Header "Status" Has Sort Order "none"
        # Test CSV Row column
        When User Goes To Next Page
        When User Clicks On Table Header "CSV row" In Table "Errors found in this upload"
        When User Is On First Page
        Then User Should See Table "Errors found in this upload" Header "CSV row" Has Sort Order "descending"
        Then User Should See Table "Errors found in this upload" Column "CSV row" Is Sorted "descending"
        When User Clicks On Table Header "CSV row" In Table "Errors found in this upload"
        Then User Should See Table "Errors found in this upload" Header "CSV row" Has Sort Order "ascending"
        Then User Should See Table "Errors found in this upload" Column "CSV row" Is Sorted "ascending"
        When User Clicks On Table Header "CSV row" In Table "Errors found in this upload"
        Then User Should See Table "Errors found in this upload" Header "CSV row" Has Sort Order "descending"
        Then User Should See Table "Errors found in this upload" Column "CSV row" Is Sorted "descending"
        # Test Applicant code column
        When User Clicks On Table Header "Applicant code" In Table "Errors found in this upload"
        Then User Should See Table "Errors found in this upload" Header "Applicant code" Has Sort Order "ascending"
        Then User Should See Table "Errors found in this upload" Column "Applicant code" Is Sorted "ascending"
        When User Clicks On Table Header "Applicant code" In Table "Errors found in this upload"
        Then User Should See Table "Errors found in this upload" Header "Applicant code" Has Sort Order "descending"
        Then User Should See Table "Errors found in this upload" Column "Applicant code" Is Sorted "descending"
        # Test Status column
        When User Clicks On Table Header "Status" In Table "Errors found in this upload"
        Then User Should See Table "Errors found in this upload" Column "Status" Is Sorted "ascending"
        When User Clicks On Table Header "Status" In Table "Errors found in this upload"
        # Verify Texts AFTER Error table
        Then User See "Upload corrected file sends all records for validation. Saving or downloading changes does not create applications." On The Page
        Then User See "Edit the remaining 38 records with errors before uploading." On The Page
        Then User See "Save a correction to download an updated CSV." On The Page
        # Buttons are diabled before Correction is made
        Then User Should See The Button "Upload corrected file" Is Disabled
        Then User Should See The Button "Download edited CSV" Is Disabled
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"

    @regression @applicationsList @applicationListEntry @ARCPOC-1502 @ARCPOC-1971 @ARCPOC-582
    Scenario: Application List - Bulk Upload Displays Header and Row Errors for an Invalid CSV
        # Application List Setup
        Given User Authenticates Via API As "user1"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time           | status | description                        | courtLocationCode |
            | todayiso | timenowhhmm-2h | OPEN   | BulkFailSortingTable_{SCENARIO_ID} | RCJ001            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Navigate To Bulk Upload
        When User Signs In With Microsoft SSO As "user1"
        When User Searches Application List With:
            | Date  | Time | Description                        | CourtSearch | Court | Status | Other location | CJA | CJASearch |
            | today |      | BulkFailSortingTable_{SCENARIO_ID} |             |       | OPEN   |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date         | Time           | Location                      | Description                        | Entries | Status |
            | todaydisplay | timenowhhmm-2h | Royal Courts of Justice Set 1 | BulkFailSortingTable_{SCENARIO_ID} | 0       | OPEN   |
        Then User See "Applications" On The Page
        Then User Clicks On The Link "Bulk upload"
        Then User Sees Title of Page Contains "Bulk upload applications"
        Then User See "Bulk upload applications" On The Page
        # Upload Invalid CSV And Wait For Validation Failure
        Given User Has No Downloaded CSVs
        When User Uploads The File "bulk-upload-modernised-with-header-error.csv"
        When User Clicks On The "Upload file" Button
        When User Waits For The File Upload To Complete
        Then User Sees Validation Error Banner "Bulk upload failed" Containing "The bulk upload could not be completed. See the table below for more details. Please re-try the upload once these errors have been resolved"
        # Verfiy page content and Error table
        Then User See "On-screen correction is not available for this file format. If validation fails, correct the source CSV and upload it again." On The Page
        Then User See "No applications were uploaded" On The Page
        Then User See "Correct the errors in your CSV, then select and upload the updated file." On The Page
        Then User Should See Table "Errors found in this upload" Has Sortable Headers "CSV row, Field, Error, Rejected value"
        Then User Verify "Edit record" Button Is Not Present In Row Of Table "Errors found in this upload" With:
            | CSV row | Field            | Error                         | Rejected value |
            | 9       | Application code | size must be between 1 and 10 | AC-NOTFOUND    |
        When User Goes To First Page
        Then User Verify "Edit record" Button Is Not Present In Row Of Table "Errors found in this upload" With:
            | CSV row | Field         | Error                                                   |
            | Header  | CSV structure | Number of data fields does not match number of headers. |
        Then User Should See The Button "Export the file with errors shown"
        Then User Should Not See The Button "Upload corrected file"
        Then User Should Not See The Button "Download edited CSV"
        # cleanup listId
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
